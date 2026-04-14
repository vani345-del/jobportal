import { Controller, Get, Patch, Body, UseGuards, Req, Param } from '@nestjs/common';
import { UsersService } from './users.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';

@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) { }

    private mapUserResponse(user: any) {
        const activeSubRecord = user.subscriptions?.find((s: any) => s.status === 'active');
        const subscriptionName = activeSubRecord?.subscription?.name || 'free';

        // Get 'about' from cp.users — profile page about is user-level, never from resumes
        const about = user.about || null;

        // DEBUG LOGGING
        // console.log('Mapping User Response. Resumes count:', user.resumes?.length);
        // if (user.resumes?.length > 0) {
        //     console.log('First Resume About:', user.resumes[0].about);
        // }

        return {
            ...user,
            // Map snake_case to camelCase for frontend
            firstName: user.first_name,
            lastName: user.last_name,
            preferredName: user.preferred_name,
            pronoun: user.pronoun,
            currentPosition: user.current_position,
            currentCompany: user.current_company,
            currentCompanyStartDate: user.current_company_start_date,
            university: user.university,
            industry: user.industry,
            city: user.city,
            state: user.state,
            country: user.country,
            // Computed location from city/state/country — no raw location column
            location: [user.city, user.state, user.country].filter(Boolean).join(', ') || null,
            currentlyActiveOn: user.currently_active_on,
            websiteUrl: user.website_url,
            websiteLabel: user.website_label,
            githubUrl: user.github_url,
            linkedinUrl: user.linkedin_url,
            about: about,
            avatar: user.avatar,
            contactNumber: user.contact_number,
            is_google: user.is_google === true,
            is_linkedin: user.is_linkedin === true,
            isGoogle: user.is_google === true,
            isLinkedin: user.is_linkedin === true,
            isLinked: user.is_linkedin === true,
            onboardingCompleted: user.onboarding_completed,
            default_resume_template_id: user.default_resume_template_id ?? null,
            defaultResumeTemplateId: user.default_resume_template_id ?? null,

            role: user.role?.name || 'job seeker',
            subscription: subscriptionName,
            subscriptionDetails: activeSubRecord ? {
                name: subscriptionName,
                startDate: activeSubRecord.start_date,
                endDate: activeSubRecord.end_date,
                status: activeSubRecord.status,
                features: activeSubRecord.subscription?.features || {},
            } : null,
        };
    }

    @Get('me')
    @UseGuards(ClerkAuthGuard)
    async getMe(@Req() req: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) return null;
        console.log('DEBUG: User fetched from DB:', JSON.stringify(user, null, 2));
        return this.mapUserResponse(user);
    }

    @Patch('me')
    @UseGuards(ClerkAuthGuard)
    async updateMe(@Req() req: any, @Body() body: any) {
        const clerkId = req.user.sub;
        console.log('DEBUG updateMe - Received body:', JSON.stringify(body, null, 2));
        console.log('DEBUG updateMe - About field:', body.about);
        const user = await this.usersService.updateProfile(clerkId, body);
        return this.mapUserResponse(user);
    }

    // TEMPORARY TEST ENDPOINT - Remove after debugging
    @Get('test/:email')
    async testGetUserByEmail(@Param('email') email: string) {
        const user = await this.usersService.findByEmail(email);
        if (!user) {
            return { error: 'User not found' };
        }
        console.log('TEST: Raw user from DB:', JSON.stringify(user, null, 2));
        const mapped = this.mapUserResponse(user);
        console.log('TEST: Mapped response:', JSON.stringify(mapped, null, 2));
        return mapped;
    }

    @Get('notification-preferences')
    @UseGuards(ClerkAuthGuard)
    async getNotificationPreferences(@Req() req: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) return null;
        return this.usersService.getNotificationPreferences(user.id);
    }

    @Patch('notification-preferences')
    @UseGuards(ClerkAuthGuard)
    async updateNotificationPreferences(@Req() req: any, @Body() body: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) return null;
        const allowed = ['email_notifications', 'weekly_reports', 'consultation_alerts', 'marketing_emails'];
        const updates: Record<string, boolean> = {};
        for (const key of allowed) {
            if (typeof body[key] === 'boolean') {
                updates[key] = body[key];
            }
        }
        return this.usersService.updateNotificationPreferences(user.id, updates as any);
    }
}
