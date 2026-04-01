import { Controller, Post, UseGuards, Req, Patch, Body } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { ClerkAuthGuard } from './guards/clerk-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private usersService: UsersService) { }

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

      console.log('[AuthController] User synced successfully:', {
        userId: user.id,
        isNewUser,
        onboardingCompleted: user.onboarding_completed
      });

      const activeSub =
        user.subscriptions?.find((s) => s.status === 'active')?.subscription
          ?.name || 'free';

      return {
        user: {
          id: user.id,
          role: user.role?.name || 'student',
          subscription: activeSub,
          onboardingCompleted: user.onboarding_completed,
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
}
