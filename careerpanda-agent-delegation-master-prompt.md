# CareerPanda — Agent Delegation System: Master Implementation Prompt

> Paste this entire document into your IDE AI. It contains everything needed to build
> the Self-Marketing Agent Delegation feature end-to-end, production-ready, without
> breaking any existing code.

---

## 0. What you are building

A **delegated access system** where:
1. A user pays for the Self-Marketing plan via Stripe → an `Order` is created → a pending assignment appears in the admin queue.
2. Admin assigns an `Agent` (an existing user whose role is upgraded to `agent`) to that user.
3. The agent logs into their own account, sees a list of assigned users, clicks one, and enters a **"acting as [User]" session** — the existing job seeker UI renders with the assigned user's data, but sensitive routes (bank, referral, password, billing) are fully blocked.
4. Every action the agent takes is audit-logged with `actedBy: agentId`.

---

## 1. Stack context (do not change these)

| Layer | Technology |
|---|---|
| Frontend | React + Vite, role-separated route groups in `App.tsx` |
| Backend | NestJS + TypeORM (PostgreSQL), feature modules under `backend/src/` |
| Auth | Clerk JWT → `ClerkAuthGuard` → user attached to request, role from DB via `RolesGuard` |
| Payments | Stripe verify-payment endpoint pattern (not webhook-first) |
| Roles | Separate `Role` entity + `role_id` FK on `User` entity, default role = "job seeker" |
| Existing modules to reference | `subscriptions`, `consultation`, `admin` — follow identical patterns |

---

## 2. New NestJS module to create

**Location:** `backend/src/agent-delegation/`

**Files to generate:**
```
agent-delegation/
  agent-delegation.module.ts
  agent-delegation.controller.ts
  agent-delegation.service.ts
  agent-delegation.guard.ts        ← new guard: DelegationGuard
  dto/
    create-order.dto.ts
    assign-agent.dto.ts
    create-application.dto.ts
  entities/
    self-marketing-order.entity.ts
    agent-assignment.entity.ts
    job-application.entity.ts
  tests/
    agent-delegation.service.spec.ts
    agent-delegation.guard.spec.ts
```

Register this module in `app.module.ts` imports array — do not touch any other existing module.

---

## 3. Database entities (TypeORM)

### 3.1 `SelfMarketingOrder` entity

```typescript
@Entity('self_marketing_orders')
export class SelfMarketingOrder {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column()
  user_id: string;

  @Column({ type: 'varchar' })
  stripe_payment_id: string;

  @Column({ type: 'varchar' })
  plan: string; // e.g. 'self_marketing_150', 'self_marketing_400'

  @Column({ type: 'int' })
  amount_cents: number;

  @Column({
    type: 'enum',
    enum: ['pending_assignment', 'assigned', 'active', 'completed', 'cancelled'],
    default: 'pending_assignment',
  })
  status: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
```

### 3.2 `AgentAssignment` entity

```typescript
@Entity('agent_assignments')
export class AgentAssignment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'agent_id' })
  agent: User;

  @Column()
  agent_id: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column()
  user_id: string;

  @ManyToOne(() => SelfMarketingOrder)
  @JoinColumn({ name: 'order_id' })
  order: SelfMarketingOrder;

  @Column()
  order_id: string;

  // Scopes the agent is allowed. Hardcoded allowed set:
  // ['jobs.read','jobs.write','resume.read','resume.write',
  //  'coverletter.write','ats.read','profile.read','applications.write']
  @Column({ type: 'simple-array' })
  allowed_scopes: string[];

  // NEVER include: 'payment.*','referral.*','account.delete','profile.write','password.*'
  @Column({
    type: 'enum',
    enum: ['active', 'paused', 'completed', 'revoked'],
    default: 'active',
  })
  status: string;

  @Column({ type: 'timestamp', nullable: true })
  expires_at: Date | null;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'assigned_by_admin_id' })
  assigned_by: User;

  @Column()
  assigned_by_admin_id: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
```

### 3.3 `JobApplication` entity

```typescript
@Entity('job_applications')
export class JobApplication {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column()
  user_id: string;

  // null if user applied themselves
  @Column({ nullable: true })
  acted_by_agent_id: string | null;

  @Column()
  company: string;

  @Column()
  role_title: string;

  @Column({ nullable: true })
  job_url: string;

  @Column({
    type: 'enum',
    enum: ['applied', 'screening', 'interview', 'offer', 'rejected', 'withdrawn'],
    default: 'applied',
  })
  status: string;

  @Column({ nullable: true })
  notes: string;

  @CreateDateColumn()
  applied_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
```

---

## 4. The DelegationGuard (core security)

This guard is the most critical piece. It must:
1. Verify the agent is logged in (delegate to existing `ClerkAuthGuard`).
2. Read `X-Acting-As-User-Id` header from the request.
3. Verify an active `AgentAssignment` exists for `(agentId, userId)`.
4. Verify the required scope for the route is in `assignment.allowed_scopes`.
5. Attach `req.delegation = { userId, agentId, scopes }` for downstream use.
6. Return `403` with a clear message on any failure.

```typescript
// agent-delegation.guard.ts
@Injectable()
export class DelegationGuard implements CanActivate {
  constructor(
    @InjectRepository(AgentAssignment)
    private assignmentRepo: Repository<AgentAssignment>,
    private reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const agentUser = request.user; // set by ClerkAuthGuard

    if (!agentUser) throw new UnauthorizedException('Not authenticated');
    if (agentUser.role?.name !== 'agent') {
      throw new ForbiddenException('Only agents can use delegation');
    }

    const targetUserId = request.headers['x-acting-as-user-id'];
    if (!targetUserId) {
      throw new BadRequestException('X-Acting-As-User-Id header required');
    }

    const requiredScope = this.reflector.get<string>(
      'delegation_scope',
      context.getHandler(),
    );

    const assignment = await this.assignmentRepo.findOne({
      where: {
        agent_id: agentUser.id,
        user_id: targetUserId,
        status: 'active',
      },
    });

    if (!assignment) {
      throw new ForbiddenException('No active assignment for this user');
    }

    if (assignment.expires_at && assignment.expires_at < new Date()) {
      throw new ForbiddenException('Assignment has expired');
    }

    if (requiredScope && !assignment.allowed_scopes.includes(requiredScope)) {
      throw new ForbiddenException(`Scope '${requiredScope}' not granted`);
    }

    // Attach delegation context for use in controllers/services
    request.delegation = {
      userId: targetUserId,
      agentId: agentUser.id,
      scopes: assignment.allowed_scopes,
      assignmentId: assignment.id,
    };

    return true;
  }
}

// Decorator to declare required scope on a route
export const RequireScope = (scope: string) =>
  SetMetadata('delegation_scope', scope);
```

---

## 5. Controller routes to implement

```typescript
// agent-delegation.controller.ts

// ── PAYMENT (called after Stripe verify, same pattern as subscriptions.controller.ts) ──
@Post('self-marketing/create-order')
@UseGuards(ClerkAuthGuard)
createOrder(@Body() dto: CreateOrderDto, @Req() req)
// Creates SelfMarketingOrder with status='pending_assignment'
// Returns order details

// ── ADMIN ROUTES (role guard: 'admin') ──
@Get('admin/self-marketing/queue')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('admin')
getPendingQueue()
// Returns all orders with status='pending_assignment', with user profile

@Post('admin/self-marketing/assign-agent')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('admin')
assignAgent(@Body() dto: AssignAgentDto, @Req() req)
// dto: { orderId, agentId, allowedScopes?, expiresAt? }
// Creates AgentAssignment, updates order status to 'assigned'
// If agentId user's role is not 'agent', upgrade it automatically

@Get('admin/self-marketing/assignments')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('admin')
getAllAssignments()
// Returns all assignments with agent + user + order details

@Patch('admin/self-marketing/assignments/:id/revoke')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('admin')
revokeAssignment(@Param('id') id: string)
// Sets assignment status='revoked'

// ── AGENT ROUTES ──
@Get('agent/my-users')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('agent')
getMyAssignedUsers(@Req() req)
// Returns all active assignments for req.user.id
// Include: user name, avatar, plan, order details, application count

@Get('agent/users/:userId/profile')
@UseGuards(ClerkAuthGuard, DelegationGuard)
@RequireScope('profile.read')
getUserProfile(@Req() req)
// Returns safe profile fields ONLY:
// name, headline, location, skills, targetRoles
// NEVER returns: password, email, phone, bank, referral balance, billing

@Get('agent/users/:userId/applications')
@UseGuards(ClerkAuthGuard, DelegationGuard)
@RequireScope('jobs.read')
getUserApplications(@Req() req)
// Returns req.delegation.userId's job applications

@Post('agent/users/:userId/applications')
@UseGuards(ClerkAuthGuard, DelegationGuard)
@RequireScope('applications.write')
addApplication(@Body() dto: CreateApplicationDto, @Req() req)
// Creates JobApplication with:
//   user_id = req.delegation.userId
//   acted_by_agent_id = req.delegation.agentId
// This is the audit trail

@Get('agent/users/:userId/resumes')
@UseGuards(ClerkAuthGuard, DelegationGuard)
@RequireScope('resume.read')
getUserResumes(@Req() req)
// Proxy to existing resume service, queried by req.delegation.userId

// ── HARDCODED BLOCKS — add to existing routes (do NOT use DelegationGuard, always block) ──
// In users.controller.ts — add this check at TOP of these route handlers:
//   PATCH /users/change-password
//   PATCH /users/change-email
//   DELETE /users/account
//   GET  /users/referral-balance
//   POST /users/referral/withdraw
//   GET  /users/billing
//   GET  /users/payment-methods
//
//   if (req.headers['x-acting-as-user-id']) {
//     throw new ForbiddenException('This action is not available in agent sessions');
//   }
```

---

## 6. DTOs

```typescript
// create-order.dto.ts
export class CreateOrderDto {
  @IsString() @IsNotEmpty() stripe_payment_id: string;
  @IsString() @IsNotEmpty() plan: string;
  @IsNumber() @Min(1) amount_cents: number;
}

// assign-agent.dto.ts
export class AssignAgentDto {
  @IsUUID() order_id: string;
  @IsUUID() agent_id: string;
  @IsArray() @IsOptional() allowed_scopes?: string[];
  @IsDateString() @IsOptional() expires_at?: string;
}

// create-application.dto.ts
export class CreateApplicationDto {
  @IsString() @IsNotEmpty() company: string;
  @IsString() @IsNotEmpty() role_title: string;
  @IsUrl() @IsOptional() job_url?: string;
  @IsString() @IsOptional() notes?: string;
}
```

---

## 7. Default allowed scopes (hardcode in service)

```typescript
export const DEFAULT_AGENT_SCOPES = [
  'jobs.read',
  'jobs.write',
  'resume.read',
  'resume.write',
  'coverletter.write',
  'ats.read',
  'profile.read',
  'applications.write',
];

// These scopes must NEVER be assignable — enforce in assignAgent() service method:
export const BLOCKED_SCOPES = [
  'payment.*',
  'referral.*',
  'account.delete',
  'profile.write',
  'password.*',
  'billing.*',
];
```

In `assignAgent()` service method, if `dto.allowed_scopes` is provided, filter out any scope that matches BLOCKED_SCOPES before saving. Throw `BadRequestException` if caller tries to assign a blocked scope.

---

## 8. Frontend implementation

### 8.1 New route groups to add in `App.tsx`

```tsx
// Add after existing route groups — follow the exact same pattern as other role groups

// Agent routes (role: 'agent')
<Route element={<AgentLayout />}>
  <Route path="/agent/dashboard" element={<AgentDashboard />} />
  <Route path="/agent/users" element={<AgentUserList />} />
  {/* Acting-as routes — these REUSE existing job seeker page components */}
  <Route path="/agent/acting-as/:userId/jobs" element={<JobsPage />} />
  <Route path="/agent/acting-as/:userId/my-jobs" element={<MyJobsPage />} />
  <Route path="/agent/acting-as/:userId/resume-builder" element={<ResumeBuilderPage />} />
  <Route path="/agent/acting-as/:userId/cover-letters" element={<CoverLettersPage />} />
  <Route path="/agent/acting-as/:userId/ats-checker" element={<ATSCheckerPage />} />
</Route>
```

Add `agent` to the role redirect map in `UserSync.tsx`:
```typescript
agent: '/agent/dashboard',
```

### 8.2 `AgentLayout` component

Wraps all `/agent/acting-as/:userId/*` routes. Reads `:userId` from params.

Responsibilities:
- Sets `X-Acting-As-User-Id` header on ALL API calls when `userId` is present (via axios interceptor or React context).
- Renders a **sticky banner at top** (non-dismissable):
  ```
  ┌─────────────────────────────────────────────────────────────┐
  │ 🟢 Acting as [User Full Name] · Self-Marketing Session      │
  │    [View Profile]  [Exit Session]                           │
  └─────────────────────────────────────────────────────────────┘
  ```
- Hides the following nav items when in acting-as mode:
  - Profile settings
  - Password / account settings
  - Referral / earnings
  - Billing / subscription
- Any click on a hidden item shows a toast: "This action is not available in agent sessions."

### 8.3 API client — delegation header interceptor

```typescript
// In your existing axios instance setup file:

// Add a delegation context (React context or Zustand slice)
// When agent is acting as a user, store: { userId, userName }

// Add request interceptor:
axiosInstance.interceptors.request.use((config) => {
  const delegation = getDelegationContext(); // from context/store
  if (delegation?.userId) {
    config.headers['X-Acting-As-User-Id'] = delegation.userId;
  }
  return config;
});
```

### 8.4 New frontend pages/components to create

| File | Purpose |
|---|---|
| `pages/agent/AgentDashboard.tsx` | Stats: assigned users count, apps submitted today |
| `pages/agent/AgentUserList.tsx` | List of assigned users with "Start Session" button |
| `components/agent/ActingAsBanner.tsx` | Sticky top banner shown during acting-as session |
| `store/delegationSlice.ts` | Zustand/Redux slice: `{ userId, userName, scopes }` |

### 8.5 Admin queue UI additions

Add to existing admin pages (do not create new admin layout):

| File | Purpose |
|---|---|
| `pages/admin/SelfMarketingQueue.tsx` | Table of pending orders with "Assign Agent" button |
| `pages/admin/AgentAssignments.tsx` | All active assignments, revoke button |
| `components/admin/AssignAgentModal.tsx` | Agent picker dropdown + confirm |

---

## 9. Security checklist — verify every item before considering done

- [ ] `DelegationGuard` always checks assignment exists AND is `status='active'` AND not expired
- [ ] `DelegationGuard` always checks required scope is in `allowed_scopes`
- [ ] Every agent write action saves `acted_by_agent_id` on the created/updated record
- [ ] All 7 sensitive routes have the `x-acting-as-user-id` header check at the top
- [ ] `BLOCKED_SCOPES` list is enforced in `assignAgent()` service — cannot be bypassed via API
- [ ] Agent role check is in `DelegationGuard` — a regular user cannot use delegation even with a valid header
- [ ] `AgentLayout` interceptor sets the header on every request — no route makes calls without it
- [ ] Frontend hides (not just disables) sensitive nav items during acting-as session
- [ ] Admin-only routes use `RolesGuard` with `@Roles('admin')` — agent cannot call admin endpoints
- [ ] Revoking an assignment immediately invalidates the session (guard queries DB every request)

---

## 10. Migration

Generate a TypeORM migration for the 3 new tables:
```bash
npm run typeorm migration:generate -- -n AgentDelegationSystem
```

Verify the migration creates:
- `self_marketing_orders`
- `agent_assignments`
- `job_applications`

With all foreign keys, indexes on `(agent_id, user_id, status)` for `agent_assignments`, and index on `(user_id, acted_by_agent_id)` for `job_applications`.

---

## 11. Implementation order (follow this sequence)

1. **Entities + migration** — create the 3 entities, run migration
2. **Module scaffold** — create `agent-delegation.module.ts`, register in `app.module.ts`
3. **Service** — implement all service methods
4. **DelegationGuard** — implement and unit test
5. **Controller** — wire all routes
6. **Sensitive route blocks** — add header check to existing sensitive routes in `users.controller.ts`
7. **Frontend: store slice** — `delegationSlice.ts` + axios interceptor
8. **Frontend: AgentLayout + banner** — `AgentLayout.tsx` + `ActingAsBanner.tsx`
9. **Frontend: Agent pages** — `AgentDashboard`, `AgentUserList`
10. **Frontend: App.tsx routes** — add agent route group + UserSync redirect
11. **Frontend: Admin queue UI** — `SelfMarketingQueue`, `AssignAgentModal`, `AgentAssignments`
12. **E2E test** — full flow: pay → admin assigns → agent sessions → app logged with agentId

---

## 12. What NOT to touch

- Do not modify `ClerkAuthGuard` or `RolesGuard` — `DelegationGuard` runs after them
- Do not modify existing User, Role, or Subscription entities
- Do not change existing Stripe webhook handler
- Do not add columns to existing tables — all new data lives in the 3 new entities
- Do not modify existing job seeker pages — `AgentLayout` wraps them, they render as-is
