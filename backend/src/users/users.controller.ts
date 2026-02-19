import { Controller, Get, Patch, Body, UseGuards, Req, Param } from '@nestjs/common';
import { UsersService } from './users.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';

@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) { }

    private mapUserResponse(user: any) {
        const activeSubRecord = user.subscriptions?.find((s: any) => s.status === 'active');
        const subscriptionName = activeSubRecord?.subscription?.name || 'free';

        // Get 'about' from resumes table (prefer default if it has content)
        const defaultResume = user.resumes?.find((r: any) => r.is_default);
        const resumeWithAbout = user.resumes?.find((r: any) => r.about);
        const aboutSource = (defaultResume?.about ? defaultResume : resumeWithAbout) || user.resumes?.[0];
        const about = aboutSource?.about || null;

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
            location: user.location,
            city: user.city,
            state: user.state,
            country: user.country,
            currentlyActiveOn: user.currently_active_on,
            websiteUrl: user.website_url,
            websiteLabel: user.website_label,
            githubUrl: user.github_url,
            linkedinUrl: user.linkedin_url,
            about: about,
            avatar: user.avatar,
            contactNumber: user.contact_number,
            onboardingCompleted: user.onboarding_completed,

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
}
