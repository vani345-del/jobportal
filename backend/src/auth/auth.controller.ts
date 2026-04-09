import { Controller, Post, UseGuards, Req, Patch, Body } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { createClerkClient } from '@clerk/clerk-sdk-node';
import { UsersService } from '../users/users.service';
import { ClerkAuthGuard } from './guards/clerk-auth.guard';
import { ConsultantApplication, ConsultantApplicationStatus } from '../users/entities/consultant-application.entity';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';

@Controller('auth')
export class AuthController {
  private readonly clerkClient;

  constructor(
    private usersService: UsersService,
    private configService: ConfigService,
    @InjectRepository(ConsultantApplication)
    private consultantRepo: Repository<ConsultantApplication>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Role)
    private roleRepo: Repository<Role>,
  ) {
    this.clerkClient = createClerkClient({
      secretKey: this.configService.get<string>('CLERK_SECRET_KEY'),
    });
  }

  private extractClientTimeZone(req: any, body: any): string {
    const bodyValue = body?.timeZone ?? body?.timezone ?? body?.time_zone;
    const headerValue = req?.headers?.['x-timezone'] ?? req?.headers?.['x-time-zone'];

    if (typeof bodyValue === 'string') return bodyValue.trim();
    if (typeof headerValue === 'string') return headerValue.trim();
    if (Array.isArray(headerValue) && typeof headerValue[0] === 'string') {
      return headerValue[0].trim();
    }

    return '';
  }

  private extractSocialFlags(clerkUser: any): { is_google: boolean; is_linkedin: boolean } {
    const providers: string[] = [];
    const addProvider = (value: any) => {
      if (!value) return;
      providers.push(String(value).toLowerCase());
    };

    const externalAccounts = [
      ...(Array.isArray(clerkUser?.externalAccounts) ? clerkUser.externalAccounts : []),
      ...(Array.isArray(clerkUser?.external_accounts) ? clerkUser.external_accounts : []),
    ];

    externalAccounts.forEach((account: any) => {
      addProvider(account?.provider);
      addProvider(account?.provider_id);
      addProvider(account?.strategy);
    });

    addProvider(clerkUser?.primaryExternalAccount?.provider);
    addProvider(clerkUser?.primary_external_account?.provider);

    return {
      is_google: providers.some((provider) => provider.includes('google')),
      is_linkedin: providers.some((provider) => provider.includes('linkedin')),
    };
  }

  @Post('sync')
  @UseGuards(ClerkAuthGuard)
  async syncUser(@Req() req: any, @Body() body: any) {
    try {
      const clerkUser = req.user;

      // Extract email - support both JWT template format and API format
      const email = clerkUser.emailAddresses?.[0]?.emailAddress // From Clerk API (camelCase)
        || clerkUser.email_addresses?.[0]?.email_address // From JWT template (snake_case)
        || clerkUser.email // From JWT template
        || clerkUser.primaryEmailAddress?.emailAddress; // From Clerk API

      // Extract name - support both formats
      const firstName = clerkUser.firstName || clerkUser.first_name || '';
      const lastName = clerkUser.lastName || clerkUser.last_name || '';
      const name = (firstName || lastName)
        ? `${firstName} ${lastName}`.trim()
        : clerkUser.fullName || clerkUser.full_name || 'User';

      console.log('[AuthController] Extracted user data:', {
        firstName,
        lastName,
        name,
        email,
        rawClerkUser: JSON.stringify(clerkUser, null, 2)
      });

      // Extract contact number - support both formats
      const contactNumber = clerkUser.phoneNumbers?.[0]?.phoneNumber // From Clerk API (camelCase)
        || clerkUser.phone_numbers?.[0]?.phone_number // From JWT template (snake_case)
        || clerkUser.contactNumber;

      // Extract referral code: cookie takes priority, body is fallback (for localStorage-stored codes)
      const referralCode = req.cookies?.careerpanda_ref || body?.referralCode || null;
      const clientTimeZone = this.extractClientTimeZone(req, body);
      const socialFlags = this.extractSocialFlags(clerkUser);
      const inviteFlowToken =
        typeof body?.consultantInviteToken === 'string'
          ? body.consultantInviteToken.trim()
          : '';

      console.log('[AuthController] Cookie check:', {
        allCookies: req.cookies,
        referralCode: referralCode,
        hasCookies: !!req.cookies,
        cookieKeys: req.cookies ? Object.keys(req.cookies) : []
      });

      console.log('[AuthController] Syncing user:', {
        clerkId: clerkUser.sub || clerkUser.id,
        email,
        name,
        firstName,
        lastName,
        referralCode,
        clerkUserKeys: Object.keys(clerkUser)
      });

      if (!email) {
        console.error('[AuthController] No email found in Clerk user object:', clerkUser);
        throw new Error('Email is required but not provided by Clerk. Please configure JWT template in Clerk Dashboard.');
      }

      const { user, isNewUser } = await this.usersService.findOrCreateByClerkId(
        clerkUser.sub || clerkUser.id,
        email,
        name,
        contactNumber,
        referralCode,
        socialFlags,
      );

      if (clientTimeZone) {
        await this.usersService.saveUserTimeZoneById(user.id, clientTimeZone);
      }

      // Fast-track admin-invited consultants only when frontend indicates invite flow.
      // This prevents manual consultant applicants from being auto-approved.
      try {
        let adminInvite: any = null;

        if (inviteFlowToken) {
          const invListRaw = await this.clerkClient.invitations.getInvitationList({ query: email });
          const invitations: any[] = Array.isArray(invListRaw)
            ? invListRaw
            : (invListRaw?.data ?? []);

          if (inviteFlowToken.startsWith('inv_')) {
            // Manual admin shared link carries invitation id; require exact invitation match.
            adminInvite = invitations.find(
              (inv: any) =>
                inv.id === inviteFlowToken &&
                inv.emailAddress?.toLowerCase() === email.toLowerCase() &&
                inv.publicMetadata?.invitedBy === 'admin' &&
                inv.publicMetadata?.role === 'consultant',
            );
          } else {
            // Clerk ticket flow: no invitation id available on client; match by email + invite metadata.
            adminInvite = invitations.find(
              (inv: any) =>
                inv.emailAddress?.toLowerCase() === email.toLowerCase() &&
                inv.publicMetadata?.invitedBy === 'admin' &&
                inv.publicMetadata?.role === 'consultant',
            );
          }
        }

        if (adminInvite) {
          // Upsert: update even if a PENDING app already exists (created by going through the form)
          const consultantRole = await this.roleRepo.findOne({ where: { name: 'consultant' } });
          if (consultantRole) {
            await this.userRepo.update(user.id, {
              role_id: consultantRole.id,
              onboarding_completed: true,
            } as any);
            user.role = consultantRole;
            user.onboarding_completed = true;
          }
          const existingApp = await this.consultantRepo.findOne({ where: { user_id: user.id } });
          if (existingApp) {
            await this.consultantRepo.update(existingApp.id, {
              status: ConsultantApplicationStatus.APPROVED,
              admin_remarks: 'Auto-approved via admin invite',
            });
          } else {
            const app = this.consultantRepo.create({
              user_id: user.id,
              status: ConsultantApplicationStatus.APPROVED,
              admin_remarks: 'Auto-approved via admin invite',
            });
            await this.consultantRepo.save(app);
          }
          // Clean up invite token from semantics — remove from localStorage client-side
          console.log('[AuthController] Admin invite detected — user fast-tracked as consultant');
        }
      } catch (metaErr) {
        console.warn('[AuthController] Could not check Clerk invitation list:', metaErr);
      }

      console.log('[AuthController] User synced successfully:', {
        userId: user.id,
        isNewUser,
        onboardingCompleted: user.onboarding_completed
      });

      const activeSub =
        user.subscriptions?.find((s) => s.status === 'active')?.subscription
          ?.name || 'free';

      const latestApp = await this.consultantRepo.findOne({
        where: { user_id: user.id },
        order: { created_at: 'DESC' },
      });

      return {
        user: {
          id: user.id,
          role: user.role?.name || 'job seeker',
          subscription: activeSub,
          onboardingCompleted: user.onboarding_completed,
          applicationStatus: latestApp?.status ?? null,
        },
        isNewUser,
        token: req.headers.authorization?.split(' ')[1] || '',
      };
    } catch (error) {
      console.error('[AuthController] Error syncing user:', error);
      throw error;
    }
  }

  @Post('onboarding/work-auth')
  @UseGuards(ClerkAuthGuard)
  async saveWorkAuth(@Req() req: any, @Body() body: any) {
    const clerkId = req.user.sub || req.user.id;
    await this.usersService.saveWorkAuth(clerkId, body);
    return { success: true };
  }

  @Post('onboarding/preferences')
  @UseGuards(ClerkAuthGuard)
  async savePreferences(@Req() req: any, @Body() body: any) {
    const clerkId = req.user.sub || req.user.id;
    await this.usersService.savePreferences(clerkId, body);
    return { success: true };
  }

  @Patch('onboarding/complete')
  @UseGuards(ClerkAuthGuard)
  async completeOnboarding(@Req() req: any, @Body() body: any) {
    const clerkUser = req.user;
    console.log('Completing onboarding for user:', clerkUser.sub || clerkUser.id);

    // Extract email - support both JWT template format and API format
    const email = clerkUser.emailAddresses?.[0]?.emailAddress // From Clerk API (camelCase)
      || clerkUser.email_addresses?.[0]?.email_address // From JWT template (snake_case)
      || clerkUser.email // From JWT template
      || clerkUser.primaryEmailAddress?.emailAddress; // From Clerk API

    // Extract name - support both formats
    const firstName = clerkUser.firstName || clerkUser.first_name || '';
    const lastName = clerkUser.lastName || clerkUser.last_name || '';
    const name = (firstName || lastName)
      ? `${firstName} ${lastName}`.trim()
      : clerkUser.fullName || clerkUser.full_name || 'User';

    // Extract contact number - support both formats
    const contactNumber = clerkUser.phoneNumbers?.[0]?.phoneNumber // From Clerk API (camelCase)
      || clerkUser.phone_numbers?.[0]?.phone_number // From JWT template (snake_case)
      || clerkUser.contactNumber;

    // Retry referral attribution at onboarding completion in case initial /auth/sync missed it.
    const referralCode = req.cookies?.careerpanda_ref || body?.referralCode || null;
    const clientTimeZone = this.extractClientTimeZone(req, body);
    const socialFlags = this.extractSocialFlags(clerkUser);

    const user = await this.usersService.completeOnboarding(
      clerkUser.sub || clerkUser.id,
      email,
      name,
      contactNumber,
      socialFlags,
    );

    if (clientTimeZone) {
      await this.usersService.saveUserTimeZoneById(user.id, clientTimeZone);
    }

    if (referralCode) {
      await this.usersService.createReferralAttributionForUser(user.id, referralCode);
    }

    return {
      success: true,
      onboardingCompleted: user.onboarding_completed,
    };
  }

  @Post('consultant/apply')
  @UseGuards(ClerkAuthGuard)
  async applyAsConsultant(@Req() req: any, @Body() body: any) {
    const clerkId = req.user.sub || req.user.id;
    const user = await this.usersService.findByClerkId(clerkId);
    if (!user) {
      throw new Error('User not found');
    }

    const normalizeText = (value: any): string | null => {
      if (typeof value !== 'string') return null;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    const parsePositiveInt = (value: any): number | null => {
      if (value === null || value === undefined || value === '') return null;
      const numeric = Number(value);
      if (!Number.isInteger(numeric) || numeric <= 0) return null;
      return numeric;
    };

    const companyName = normalizeText(body.companyName);
    const industryName = normalizeText(body.industry);
    const requestedIndustryId = parsePositiveInt(body.industryId ?? body.industry_id);
    const experience = normalizeText(body.experience);
    const credentials = normalizeText(body.credentials);
    const linkedinUrl = normalizeText(body.linkedinUrl);
    const portfolioUrl = normalizeText(body.portfolioUrl);
    const location = normalizeText(body.location);
    const city = normalizeText(body.city);
    const state = normalizeText(body.state);
    const country = normalizeText(body.country);

    let resolvedIndustryId = requestedIndustryId;
    if (!resolvedIndustryId && industryName) {
      const [match] = await this.userRepo.query(
        `SELECT id FROM md.industries WHERE LOWER(name) = LOWER($1) LIMIT 1`,
        [industryName],
      );

      if (match?.id) {
        resolvedIndustryId = Number(match.id);
      }
    }

    const clientTimeZone = this.extractClientTimeZone(req, body);

    // Update user profile with consultant info
    const profileUpdate: Record<string, any> = {
      onboarding_completed: true,
    };
    if (linkedinUrl) profileUpdate.linkedin_url = linkedinUrl;
    if (companyName) profileUpdate.current_company = companyName;
    if (location) profileUpdate.location = location;
    if (city) profileUpdate.city = city;
    if (state) profileUpdate.state = state;
    if (country) profileUpdate.country = country;
    if (resolvedIndustryId) profileUpdate.industry_id = resolvedIndustryId;
    await this.userRepo.update({ id: user.id }, profileUpdate);

    if (clientTimeZone) {
      await this.usersService.saveUserTimeZoneById(user.id, clientTimeZone);
    }

    // Return existing pending application if already submitted
    const existing = await this.consultantRepo.findOne({
      where: { user_id: user.id, status: ConsultantApplicationStatus.PENDING },
    });
    if (existing) {
      if (experience) existing.experience = experience;
      if (credentials) existing.credentials = credentials;
      if (linkedinUrl) existing.linkedin_url = linkedinUrl;
      if (portfolioUrl) existing.portfolio_url = portfolioUrl;
      await this.consultantRepo.save(existing);
      return { success: true, status: existing.status, applicationId: existing.id };
    }

    // Correct field mapping:
    // credentials = certification/proof text (for admin verification)
    // company name is stored in cp.users.current_company
    const app = this.consultantRepo.create({
      user_id: user.id,
      experience,
      credentials,
      linkedin_url: linkedinUrl,
      portfolio_url: portfolioUrl,
      status: ConsultantApplicationStatus.PENDING,
    });
    const saved = await this.consultantRepo.save(app);

    return { success: true, status: saved.status, applicationId: saved.id };
  }
}
