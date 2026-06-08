import {
  BadRequestException,
  Body,
  Controller,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { createClerkClient } from '@clerk/clerk-sdk-node';
import { UsersService } from '../users/users.service';
import { ClerkAuthGuard } from './guards/clerk-auth.guard';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import {
  ProfileRequest,
  ProfileRequestStatus,
  ProfileType,
} from '../users/entities/profile-request.entity';
import { SaveWorkAuthDto } from './dto/save-work-auth.dto';
import { EmailNotificationService } from '../email/email-notification.service';
import { EmailCustomTags } from '../email/email-custom-tags';

@Controller('auth')
export class AuthController {
  private readonly clerkClient;

  constructor(
    private usersService: UsersService,
    private configService: ConfigService,
    @InjectRepository(ProfileRequest)
    private profileRequestRepo: Repository<ProfileRequest>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Role)
    private roleRepo: Repository<Role>,
    private readonly emailNotificationService: EmailNotificationService,
  ) {
    this.clerkClient = createClerkClient({
      secretKey: this.configService.get<string>('CLERK_SECRET_KEY'),
    });
  }

  private extractClientTimeZone(req: any, body: any): string {
    const bodyValue = body?.timeZone ?? body?.timezone ?? body?.time_zone;
    const headerValue =
      req?.headers?.['x-timezone'] ?? req?.headers?.['x-time-zone'];

    if (typeof bodyValue === 'string') return bodyValue.trim();
    if (typeof headerValue === 'string') return headerValue.trim();
    if (Array.isArray(headerValue) && typeof headerValue[0] === 'string') {
      return headerValue[0].trim();
    }

    return '';
  }

  private extractSocialFlags(clerkUser: any): {
    is_google: boolean;
    is_linkedin: boolean;
  } {
    const providers: string[] = [];
    const addProvider = (value: any) => {
      if (!value) return;
      providers.push(String(value).toLowerCase());
    };

    const externalAccounts = [
      ...(Array.isArray(clerkUser?.externalAccounts)
        ? clerkUser.externalAccounts
        : []),
      ...(Array.isArray(clerkUser?.external_accounts)
        ? clerkUser.external_accounts
        : []),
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

  private normalizeText(value: any): string | null {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private normalizePreviousWorks(value: any): string[] | null {
    if (Array.isArray(value)) {
      const normalized = value
        .map((entry) => this.normalizeText(entry))
        .filter((entry): entry is string => Boolean(entry));
      return normalized.length > 0 ? normalized : null;
    }

    const parsed = this.normalizeText(value);
    if (!parsed) return null;

    const normalized = parsed
      .split(/[\n,]/)
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);

    return normalized.length > 0 ? normalized : null;
  }

  private resolveProfileType(rawProfileType: any): ProfileType {
    const numeric = Number(rawProfileType);

    if (numeric === ProfileType.CONSULTANT) return ProfileType.CONSULTANT;
    if (numeric === ProfileType.AUTHOR) return ProfileType.AUTHOR;
    if (numeric === ProfileType.RECRUITER) return ProfileType.RECRUITER;

    throw new BadRequestException(
      'profileType must be 1 (Consultant), 2 (Author), or 3 (Recruiter).',
    );
  }

  private buildProfileRequestPayload(
    body: any,
    profileType: ProfileType,
  ): Partial<ProfileRequest> {
    // Keep legacy aliases to avoid breaking old payloads while transitioning to unified field names.
    const resume = this.normalizeText(
      body?.resume ?? body?.cv ?? body?.credentials,
    );
    const workingCompany = this.normalizeText(
      body?.workingCompany ?? body?.working_company ?? body?.companyName,
    );
    const currentRoleName = this.normalizeText(
      body?.currentRoleName ??
        body?.current_role_name ??
        body?.currentPosition ??
        body?.current_position,
    );
    const previousWorks = this.normalizePreviousWorks(
      body?.previousWorks ?? body?.previous_works,
    );
    const experience = this.normalizeText(body?.experience);
    const linkedinUrl = this.normalizeText(
      body?.linkedinUrl ?? body?.linkedin_url,
    );
    const portfolioUrl = this.normalizeText(
      body?.portfolioUrl ?? body?.portfolio_url,
    );

    return {
      profile_type: profileType,
      resume,
      working_company: workingCompany,
      current_role_name: currentRoleName,
      previous_works: previousWorks,
      experience,
      linkedin_url: linkedinUrl,
      portfolio_url: portfolioUrl,
    };
  }

  private async submitProfileRequest(
    userId: number,
    body: any,
    profileType: ProfileType,
  ) {
    const payload = this.buildProfileRequestPayload(body, profileType);

    // Keep consultant flow behavior where application paths mark onboarding as complete.
    await this.userRepo.update({ id: userId }, { onboarding_completed: true });

    const existingPending = await this.profileRequestRepo.findOne({
      where: {
        user_id: userId,
        profile_type: profileType,
        status: ProfileRequestStatus.PENDING,
      },
      order: { created_at: 'DESC' },
    });

    if (existingPending) {
      Object.assign(existingPending, payload);
      existingPending.status = ProfileRequestStatus.PENDING;
      const savedExisting = await this.profileRequestRepo.save(existingPending);

      await this.notifyAdminsProfileRequest(
        userId,
        profileType,
        savedExisting.id,
      );

      return {
        success: true,
        status: savedExisting.status,
        applicationId: savedExisting.id,
      };
    }

    const request = this.profileRequestRepo.create({
      user_id: userId,
      status: ProfileRequestStatus.PENDING,
      ...payload,
    });
    const saved = await this.profileRequestRepo.save(request);

    await this.notifyAdminsProfileRequest(userId, profileType, saved.id);

    return {
      success: true,
      status: saved.status,
      applicationId: saved.id,
    };
  }

  private async notifyAdminsProfileRequest(
    userId: number,
    profileType: ProfileType,
    applicationId: number,
  ): Promise<void> {
    let customTag: string | null = null;
    if (profileType === ProfileType.AUTHOR) {
      customTag = EmailCustomTags.ADMIN_NEW_AUTHOR_REQUEST;
    }
    if (profileType === ProfileType.CONSULTANT) {
      customTag = EmailCustomTags.ADMIN_NEW_CONSULTANT_REQUEST;
    }

    if (!customTag) {
      return;
    }

    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['id', 'first_name', 'last_name', 'email'],
    });

    await this.emailNotificationService.sendToAdminsByTag({
      customTag,
      role: 'ADMIN',
      variables: {
        applicant_name: [user?.first_name, user?.last_name]
          .filter(Boolean)
          .join(' ')
          .trim(),
        applicant_email: user?.email || '',
      },
      eventName: 'profile_request_submitted',
      entityId: `${applicationId}`,
      featureFlagKey: 'EMAIL_FEATURE_PROFILE_REQUESTS_ENABLED',
    });
  }

  @Post('sync')
  @UseGuards(ClerkAuthGuard)
  async syncUser(@Req() req: any, @Body() body: any) {
    try {
      const clerkUser = req.user;

      // Extract email - support both JWT template format and API format
      let email =
        clerkUser.emailAddresses?.[0]?.emailAddress || // From Clerk API (camelCase)
        clerkUser.email_addresses?.[0]?.email_address || // From JWT template (snake_case)
        clerkUser.email || // From JWT template
        clerkUser.primaryEmailAddress?.emailAddress; // From Clerk API

      if (!email) {
        // Fallback to checking external accounts (e.g. LinkedIn OIDC if email is nested or missing from primary)
        const extAccount = clerkUser.externalAccounts?.[0] || clerkUser.external_accounts?.[0];
        if (extAccount?.emailAddress) {
          email = extAccount.emailAddress;
        } else if (extAccount?.email_address) {
          email = extAccount.email_address;
        } else {
          // Generate a safe fallback email if absolutely no email is provided
          const clerkId = clerkUser.sub || clerkUser.id;
          email = `${clerkId}@placeholder.clerk.com`;
        }
      }

      // Extract name - support both formats
      let firstName = clerkUser.firstName || clerkUser.first_name || '';
      let lastName = clerkUser.lastName || clerkUser.last_name || '';

      if (!firstName && !lastName) {
        // Fallback to external accounts
        const extAccount = clerkUser.externalAccounts?.[0] || clerkUser.external_accounts?.[0];
        if (extAccount) {
          firstName = extAccount.firstName || extAccount.first_name || '';
          lastName = extAccount.lastName || extAccount.last_name || '';
        }
      }

      const name =
        firstName || lastName
          ? `${firstName} ${lastName}`.trim()
          : clerkUser.fullName || clerkUser.full_name || 'User';

      console.log('[AuthController] Extracted user data:', {
        firstName,
        lastName,
        name,
        email,
        rawClerkUser: JSON.stringify(clerkUser, null, 2),
      });

      // Extract contact number - support both formats
      const contactNumber =
        clerkUser.phoneNumbers?.[0]?.phoneNumber || // From Clerk API (camelCase)
        clerkUser.phone_numbers?.[0]?.phone_number || // From JWT template (snake_case)
        clerkUser.contactNumber;

      // Extract referral code: cookie takes priority, body is fallback (for localStorage-stored codes)
      const referralCode =
        req.cookies?.careerpanda_ref || body?.referralCode || null;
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
        cookieKeys: req.cookies ? Object.keys(req.cookies) : [],
      });

      console.log('[AuthController] Syncing user:', {
        clerkId: clerkUser.sub || clerkUser.id,
        email,
        name,
        firstName,
        lastName,
        referralCode,
        clerkUserKeys: Object.keys(clerkUser),
      });

      if (!email) {
        console.error(
          '[AuthController] No email found in Clerk user object:',
          clerkUser,
        );
        throw new Error(
          'Email is required but not provided by Clerk. Please configure JWT template in Clerk Dashboard.',
        );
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
          const invListRaw =
            await this.clerkClient.invitations.getInvitationList({
              query: email,
            });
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
          const consultantRole = await this.roleRepo.findOne({
            where: { name: 'consultant' },
          });
          if (consultantRole) {
            await this.userRepo.update(user.id, {
              role_id: consultantRole.id,
              onboarding_completed: true,
            } as any);
            user.role = consultantRole;
            user.onboarding_completed = true;
          }
          const existingRequest = await this.profileRequestRepo.findOne({
            where: {
              user_id: user.id,
              profile_type: ProfileType.CONSULTANT,
            },
            order: { created_at: 'DESC' },
          });

          if (existingRequest) {
            await this.profileRequestRepo.update(existingRequest.id, {
              status: ProfileRequestStatus.APPROVED,
              admin_remarks: 'Auto-approved via admin invite',
            });
          } else {
            const app = this.profileRequestRepo.create({
              user_id: user.id,
              profile_type: ProfileType.CONSULTANT,
              status: ProfileRequestStatus.APPROVED,
              admin_remarks: 'Auto-approved via admin invite',
            });
            await this.profileRequestRepo.save(app);
          }
          // Clean up invite token from semantics — remove from localStorage client-side
          console.log(
            '[AuthController] Admin invite detected — user fast-tracked as consultant',
          );
        }
      } catch (metaErr) {
        console.warn(
          '[AuthController] Could not check Clerk invitation list:',
          metaErr,
        );
      }

      console.log('[AuthController] User synced successfully:', {
        userId: user.id,
        isNewUser,
        onboardingCompleted: user.onboarding_completed,
      });

      const activeSub =
        user.subscriptions?.find((s) => s.status === 'active')?.subscription
          ?.name || 'free';

      const latestRequest = await this.profileRequestRepo.findOne({
        where: { user_id: user.id },
        order: { created_at: 'DESC' },
      });

      const consultantAccountEnabled =
        await this.usersService.isConsultantAccountEnabled(
          user.id,
          user.role?.name,
        );

      return {
        user: {
          id: user.id,
          role: user.role?.name || 'job seeker',
          subscription: activeSub,
          onboardingCompleted: user.onboarding_completed,
          applicationStatus: latestRequest?.status ?? null,
          applicationProfileType: latestRequest?.profile_type ?? null,
          consultantAccountEnabled,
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
  async saveWorkAuth(@Req() req: any, @Body() body: SaveWorkAuthDto) {
    if (body.startDate && body.expiryDate && body.expiryDate < body.startDate) {
      throw new BadRequestException('expiryDate must be after startDate');
    }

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
    console.log(
      'Completing onboarding for user:',
      clerkUser.sub || clerkUser.id,
    );

      // Extract email - support both JWT template format and API format
      let email =
        clerkUser.emailAddresses?.[0]?.emailAddress || // From Clerk API (camelCase)
        clerkUser.email_addresses?.[0]?.email_address || // From JWT template (snake_case)
        clerkUser.email || // From JWT template
        clerkUser.primaryEmailAddress?.emailAddress; // From Clerk API

      if (!email) {
        // Fallback to checking external accounts (e.g. LinkedIn OIDC if email is nested or missing from primary)
        const extAccount = clerkUser.externalAccounts?.[0] || clerkUser.external_accounts?.[0];
        if (extAccount?.emailAddress) {
          email = extAccount.emailAddress;
        } else if (extAccount?.email_address) {
          email = extAccount.email_address;
        } else {
          // Generate a safe fallback email if absolutely no email is provided
          const clerkId = clerkUser.sub || clerkUser.id;
          email = `${clerkId}@placeholder.clerk.com`;
        }
      }

      // Extract name - support both formats
      let firstName = clerkUser.firstName || clerkUser.first_name || '';
      let lastName = clerkUser.lastName || clerkUser.last_name || '';

      if (!firstName && !lastName) {
        // Fallback to external accounts
        const extAccount = clerkUser.externalAccounts?.[0] || clerkUser.external_accounts?.[0];
        if (extAccount) {
          firstName = extAccount.firstName || extAccount.first_name || '';
          lastName = extAccount.lastName || extAccount.last_name || '';
        }
      }

      const name =
        firstName || lastName
          ? `${firstName} ${lastName}`.trim()
          : clerkUser.fullName || clerkUser.full_name || 'User';

    // Extract contact number - support both formats
    const contactNumber =
      clerkUser.phoneNumbers?.[0]?.phoneNumber || // From Clerk API (camelCase)
      clerkUser.phone_numbers?.[0]?.phone_number || // From JWT template (snake_case)
      clerkUser.contactNumber;

    // Retry referral attribution at onboarding completion in case initial /auth/sync missed it.
    const referralCode =
      req.cookies?.careerpanda_ref || body?.referralCode || null;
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
      await this.usersService.createReferralAttributionForUser(
        user.id,
        referralCode,
      );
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

    const clientTimeZone = this.extractClientTimeZone(req, body);
    if (clientTimeZone) {
      await this.usersService.saveUserTimeZoneById(user.id, clientTimeZone);
    }

    return this.submitProfileRequest(user.id, body, ProfileType.CONSULTANT);
  }

  @Post('profile-requests/apply')
  @UseGuards(ClerkAuthGuard)
  async applyProfileRequest(@Req() req: any, @Body() body: any) {
    const clerkId = req.user.sub || req.user.id;
    const user = await this.usersService.findByClerkId(clerkId);
    if (!user) {
      throw new Error('User not found');
    }

    const profileType = this.resolveProfileType(
      body?.profileType ?? body?.profile_type,
    );

    const clientTimeZone = this.extractClientTimeZone(req, body);
    if (clientTimeZone) {
      await this.usersService.saveUserTimeZoneById(user.id, clientTimeZone);
    }

    return this.submitProfileRequest(user.id, body, profileType);
  }
}
