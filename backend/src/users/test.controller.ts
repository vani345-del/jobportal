import { Controller, Get, UseGuards } from '@nestjs/common';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SubscriptionGuard } from '../auth/guards/subscription.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequireSubscription } from '../auth/decorators/subscription.decorator';

@Controller('test')
export class TestController {

    @Get('public')
    getPublic() {
        return { message: 'This is a public route' };
    }

    @Get('authenticated')
    @UseGuards(ClerkAuthGuard)
    getAuthenticated() {
        return { message: 'You are authenticated with Clerk' };
    }

    @Get('admin-only')
    @UseGuards(ClerkAuthGuard, RolesGuard)
    @Roles('admin')
    getAdminOnly() {
        return { message: 'Welcome, Admin!' };
    }

    @Get('student-only')
    @UseGuards(ClerkAuthGuard, RolesGuard)
    @Roles('student')
    getStudentOnly() {
        return { message: 'Welcome, Student!' };
    }

    @Get('pro-feature')
    @UseGuards(ClerkAuthGuard, SubscriptionGuard)
    @RequireSubscription('pro', 'premium')
    getProFeature() {
        return { message: 'You have access to Pro/Premium features!' };
    }

    @Get('free-feature')
    @UseGuards(ClerkAuthGuard, SubscriptionGuard)
    @RequireSubscription('free', 'pro', 'premium')
    getFreeFeature() {
        return { message: 'You have access to Free/Pro/Premium features!' };
    }
}
