# CareerPanda — Agent Job Application Flow: Production Implementation Prompt

> This prompt continues from the Agent Delegation System already built.
> Paste this entire document into your IDE AI.
> The delegation Redux store, axios interceptor, and X-Acting-As-User-Id header are already in place.
> The only missing pieces are listed below — do not rebuild what already exists.

---

## Context: What is already working

- `AgentAssignment` entity + `agent_assignments` table: exists
- `delegationSlice.ts` with `setDelegation` / `clearDelegation`: exists
- Axios interceptor injecting `X-Acting-As-User-Id` header: exists
- `DelegationGuard` + `RequireScope` decorator: exists
- Agent dashboard with assigned users list: exists
- `ActingAsBanner` component: exists

## What is NOT working yet (the only gaps to fix)

1. Backend `/api/my-jobs/*` endpoints ignore the delegation header — always use agent's JWT identity
2. Backend `/api/jobs/search` enrichment uses agent's identity — shows agent's applied/saved status, not the user's
3. Frontend agent dashboard has no "Enter Session" button to navigate to `/jobs`
4. Cover letter and resume generation endpoints ignore delegation header — generate for agent, not for user
5. `AgentUserView` still has the manual "Log Application" form — replace with session entry CTA

---

## Phase 1 — Backend: `resolveEffectiveDelegation()` utility

### 1.1 Add to `delegation.guard.ts` as an exported helper function

This function is the single source of truth for "who is this request acting for".
It must be called at the top of every delegation-aware endpoint.

```typescript
// Add to delegation.guard.ts — export alongside DelegationGuard

export async function resolveEffectiveDelegation(
  request: any,
  assignmentRepo: Repository<AgentAssignment>,
  requiredScope?: string,
): Promise<{ userId: string; isDelegate: boolean; agentId?: string; assignmentId?: string }> {
  const delegationHeader = request.headers['x-acting-as-user-id'];

  // No header — regular user flow, use their own JWT identity
  if (!delegationHeader) {
    return { userId: request.user.id, isDelegate: false };
  }

  // Header present — validate the agent has an active assignment for this user
  const agentUser = request.user;

  if (!agentUser) {
    throw new UnauthorizedException('Not authenticated');
  }

  if (agentUser.role?.name !== 'agent') {
    throw new ForbiddenException('Only agents may use delegation header');
  }

  const assignment = await assignmentRepo.findOne({
    where: {
      agent_id: agentUser.id,
      user_id: delegationHeader,
      status: 'active',
    },
  });

  if (!assignment) {
    throw new ForbiddenException(
      'No active assignment: agent is not authorized to act for this user',
    );
  }

  if (assignment.expires_at && assignment.expires_at < new Date()) {
    throw new ForbiddenException('Assignment has expired');
  }

  if (requiredScope && !assignment.allowed_scopes.includes(requiredScope)) {
    throw new ForbiddenException(
      `Scope '${requiredScope}' is not granted for this assignment`,
    );
  }

  return {
    userId: delegationHeader,
    isDelegate: true,
    agentId: agentUser.id,
    assignmentId: assignment.id,
  };
}
```

**Important:** Regular users (no delegation header) are completely unaffected.
The function returns their own `req.user.id` and `isDelegate: false`.
All existing service calls below continue working exactly as before.

---

## Phase 2 — Backend: Update `my-jobs.controller.ts`

### 2.1 Module wiring

In `my-jobs.module.ts`:
- Import `AgentAssignment` entity directly (do not import all of SelfMarketingModule)
- Add `TypeOrmModule.forFeature([AgentAssignment])` to imports

```typescript
// my-jobs.module.ts
@Module({
  imports: [
    TypeOrmModule.forFeature([
      // ... existing entities ...
      AgentAssignment, // ADD THIS
    ]),
  ],
  // ... rest unchanged
})
```

### 2.2 Inject `AgentAssignment` repo in controller

```typescript
// my-jobs.controller.ts
constructor(
  private myJobsService: MyJobsService,
  // ADD:
  @InjectRepository(AgentAssignment)
  private assignmentRepo: Repository<AgentAssignment>,
) {}
```

### 2.3 Update ALL 7 endpoints — replace identity resolution

For every endpoint in `my-jobs.controller.ts`, replace the current pattern:
```typescript
// BEFORE (agent's own identity used — WRONG for delegation)
const user = await this.usersService.findByClerkId(req.user.sub);
const userId = user.id;
```

With:
```typescript
// AFTER (delegation-aware)
const delegation = await resolveEffectiveDelegation(
  req,
  this.assignmentRepo,
  'jobs.read', // use 'jobs.write' for mutating endpoints
);
const userId = delegation.userId;
```

**Scope mapping for each endpoint:**

| Endpoint | HTTP | Scope |
|---|---|---|
| Get tracked jobs list | GET | `jobs.read` |
| Get single tracked job | GET | `jobs.read` |
| Save a job | POST | `jobs.write` |
| Apply to a job | POST | `jobs.write` |
| Update application status | PATCH | `jobs.write` |
| Delete/unsave a job | DELETE | `jobs.write` |
| Get application stats | GET | `jobs.read` |

**No changes to `MyJobsService`** — it already accepts `userId` as a parameter.
The service does not know or care whether the userId came from JWT or delegation.

### 2.4 Audit trail on write operations

For any POST/PATCH endpoint that creates or updates a `cp.jobs` row,
pass `actedByAgentId` to the service:

```typescript
const delegation = await resolveEffectiveDelegation(req, this.assignmentRepo, 'jobs.write');

await this.myJobsService.applyToJob({
  userId: delegation.userId,
  jobId: dto.jobId,
  // ADD THIS — service should save it if the column exists, ignore if not
  actedByAgentId: delegation.isDelegate ? delegation.agentId : null,
  ...dto,
});
```

If `cp.jobs` table does not already have `acted_by_agent_id` column:
- Add it as a nullable UUID column
- Generate a migration: `npm run typeorm migration:generate -- -n AddActedByAgentToJobs`

---

## Phase 3 — Backend: Update `jobs.controller.ts` (search/browse)

### 3.1 Update `searchJobs` endpoint only

The job search endpoint calls `enrichJobsWithArtifactIds(userId, jobs)` to mark
which jobs the current user has already applied to or saved.
When an agent is in a delegation session, this enrichment must use the **assigned user's** ID.

```typescript
// jobs.controller.ts — searchJobs endpoint
// After resolving the JWT user, add:

let effectiveUserId = jwtUser?.id ?? 0; // existing logic

// ADD: delegation override for enrichment
if (request.headers['x-acting-as-user-id'] && jwtUser?.role?.name === 'agent') {
  const delegation = await resolveEffectiveDelegation(
    request,
    this.assignmentRepo,
    'jobs.read',
  );
  effectiveUserId = delegation.userId;
}

// Then pass effectiveUserId to enrichJobsWithArtifactIds as before
const enriched = await this.jobsService.enrichJobsWithArtifactIds(effectiveUserId, jobs);
```

Wire `AgentAssignment` repo into `jobs.module.ts` and `jobs.controller.ts`
using the same pattern as Phase 2.

---

## Phase 4 — Backend: Resume and cover letter generation

### 4.1 Resume generation endpoint

In `resume.controller.ts` (or wherever resume generation is handled):

```typescript
const delegation = await resolveEffectiveDelegation(
  req,
  this.assignmentRepo,
  'resume.read', // or 'resume.write' for create/update
);
const userId = delegation.userId;
// Pass userId to resume service — no service changes needed
```

### 4.2 Cover letter generation endpoint

In `cover-letter.controller.ts` (or equivalent):

```typescript
const delegation = await resolveEffectiveDelegation(
  req,
  this.assignmentRepo,
  'coverletter.write',
);
const userId = delegation.userId;
// Cover letter is generated using the ASSIGNED USER's profile data
// The agent's profile must NOT be used
```

**Critical:** The cover letter and resume generation services must pull the
user's profile (name, skills, experience, target roles) using `userId` — not
from `req.user`. Verify this is already the case. If `req.user` is used
directly inside the service to fetch profile data, that must be changed to
accept `userId` as a parameter.

---

## Phase 5 — Frontend: Agent dashboard "Enter Session" button

### 5.1 Update `AgentDashboard.tsx` — user card action

On each assigned user card, replace any existing placeholder with:

```tsx
const handleEnterSession = (user: AssignedUser) => {
  dispatch(setDelegation({
    userId: user.user_id,
    userName: user.user_name,
    userAvatar: user.user_avatar ?? null,
    scopes: user.scopes,              // from API response
    assignmentId: user.assignment_id, // from API response
  }));
  navigate('/jobs');
};

// In JSX:
<button onClick={() => handleEnterSession(user)}>
  Enter Session →
</button>
```

The agent lands on `/jobs` — the exact same jobs page the user sees.
The `ActingAsBanner` is already rendered by `DashboardNavbar` when `state.delegation.userId` is truthy.
The axios interceptor is already injecting the header.
No other frontend changes needed for the jobs browsing flow.

### 5.2 Update `AgentUserView.tsx` — replace manual log form

Remove the "Log Application" modal/form entirely (the one with company, role_title, job_url, status, notes inputs).

Replace with:

```tsx
<div className="agent-session-cta">
  <p>
    To apply jobs on behalf of {user.user_name}, enter their session
    and use the live jobs board.
  </p>
  <button onClick={() => handleEnterSession(user)}>
    Browse & Apply Jobs →
  </button>
</div>

{/* Keep the applications history section below */}
<ApplicationsHistoryList userId={user.user_id} />
```

The `ApplicationsHistoryList` reads from `GET /api/agent/users/:userId/applications`
which returns the audit trail from `cp.self_marketing_applications`.
Keep this — it is the activity log for the admin and user to review.

### 5.3 Verify `DelegationBanner` covers all routes

The banner must appear on `/jobs`, `/my-jobs`, `/resume-builder`, `/cover-letters`, `/ats-checker` — everywhere the agent might navigate during a session.

If `DashboardNavbar` (which renders the banner) is not present on all these routes, move the banner render to the root layout component that wraps all authenticated routes. It should read `state.delegation.userId` and render at the very top of the page regardless of route.

### 5.4 "Exit Session" clears and redirects

```tsx
// In ActingAsBanner or DashboardNavbar:
const handleExitSession = () => {
  dispatch(clearDelegation());
  navigate('/agent/dashboard');
};
```

Also add a `beforeunload` / route change listener:
```tsx
// In AgentLayout or root auth layout:
// When delegation is active and agent navigates to /agent/dashboard,
// automatically clear delegation.
useEffect(() => {
  if (location.pathname === '/agent/dashboard' && delegation.userId) {
    dispatch(clearDelegation());
  }
}, [location.pathname]);
```

---

## Phase 6 — Hardcoded blocks on sensitive routes (verify these exist)

These must be at the TOP of the handler, before any service call.
If not already present from the previous implementation phase, add now:

```typescript
// In users.controller.ts — these 7 routes:
// PATCH  /users/change-password
// PATCH  /users/change-email
// DELETE /users/account
// GET    /users/referral-balance
// POST   /users/referral/withdraw
// GET    /users/billing
// GET    /users/payment-methods

if (request.headers['x-acting-as-user-id']) {
  throw new ForbiddenException(
    'This action cannot be performed in an agent session',
  );
}
```

These routes throw immediately regardless of whether the assignment is valid.
No scope can override this. This is unconditional.

---

## Data flow diagram (text)

```
Agent logs in (own JWT)
  → Clicks "Enter Session" on user card
  → Redux: setDelegation({ userId: 'abc123', scopes: [...] })
  → navigate('/jobs')

Agent on /jobs page
  → axios interceptor sets header: X-Acting-As-User-Id: abc123
  → GET /api/jobs/search
      → jobs.controller: resolveEffectiveDelegation → userId='abc123'
      → enrichJobsWithArtifactIds('abc123', jobs)
      → Returns jobs marked with USER's applied/saved status ✓

Agent clicks "Apply" on a job
  → POST /api/my-jobs/apply { jobId: 'xyz' }
      → my-jobs.controller: resolveEffectiveDelegation → userId='abc123', agentId='agent99'
      → myJobsService.applyToJob({ userId: 'abc123', actedByAgentId: 'agent99', ... })
      → cp.jobs row created: user_id='abc123', acted_by_agent_id='agent99' ✓

Agent generates cover letter for job
  → POST /api/cover-letters/generate { jobId: 'xyz' }
      → cover-letter.controller: resolveEffectiveDelegation → userId='abc123'
      → Fetches USER's profile (name, skills, experience) ✓
      → Cover letter generated for the USER, not the agent ✓

Agent navigates to /my-jobs
  → GET /api/my-jobs
      → resolveEffectiveDelegation → userId='abc123'
      → Returns USER's tracked jobs, not agent's ✓

Agent exits session
  → Redux: clearDelegation()
  → navigate('/agent/dashboard')
  → All subsequent requests use agent's own JWT identity again ✓
```

---

## Verification checklist — test every item before done

- [ ] Agent enters session → banner shows "Acting as [User Name]"
- [ ] `/jobs` page shows user's applied/saved status on each card (not agent's)
- [ ] Applying a job → `cp.jobs` row has `user_id = assigned user`, `acted_by_agent_id = agent`
- [ ] Cover letter generates from assigned user's profile data
- [ ] Resume builder loads assigned user's resumes
- [ ] `/my-jobs` shows assigned user's tracked applications
- [ ] `GET /api/agent/users/:userId/applications` still returns audit trail
- [ ] Hitting `PATCH /users/change-password` with delegation header → 403
- [ ] Hitting `GET /users/referral-balance` with delegation header → 403
- [ ] Regular user (no header) hitting `/api/my-jobs` — completely unaffected
- [ ] Agent WITHOUT delegation header hitting `/api/my-jobs` — uses agent's own identity
- [ ] Agent with invalid/expired assignment → 403 from `resolveEffectiveDelegation`
- [ ] Exit session → clears Redux → next request has no delegation header → agent's own data

---

## What NOT to change

- Do not modify `MyJobsService` method signatures (pass userId as before)
- Do not modify the jobs fetching/polling logic (third-party + own jobs still fetch normally)
- Do not modify `ClerkAuthGuard` or `RolesGuard`
- Do not remove `cp.self_marketing_applications` table — it is the audit trail
- Do not add any new Redux state beyond what `delegationSlice` already has
- Do not create new job seeker pages for agents — they use the exact same components
