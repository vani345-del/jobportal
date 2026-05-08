import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { Subscription } from './entities/subscription.entity';
import { UserSubscription, SubscriptionStatus } from './entities/user-subscription.entity';
import { Resume } from '../profile/entities/resume.entity';
import { Referral, ReferralStatus } from './entities/referral.entity';
import { WorkAuthorizationType } from '../profile/entities/work-authorization-type.entity';
import { UserWorkAuthorization } from '../profile/entities/user-work-authorization.entity';
import { UserWorkAuthSummary } from '../profile/entities/user-work-auth-summary.entity';
import { UserTargetRole } from '../profile/entities/user-target-role.entity';
import { UserTargetCompany } from '../profile/entities/user-target-company.entity';
import { UserNotificationPreferences } from './entities/user-notification-preferences.entity';
import { EmailNotificationService } from '../email/email-notification.service';
import { EmailCustomTags } from '../email/email-custom-tags';

@Injectable()
export class UsersService {
    private readonly logger = new Logger(UsersService.name);

    constructor(
        @InjectRepository(User)
        private usersRepository: Repository<User>,
        @InjectRepository(Role)
        private roleRepository: Repository<Role>,
        @InjectRepository(Subscription)
        private subscriptionRepository: Repository<Subscription>,
        @InjectRepository(UserSubscription)
        private userSubscriptionRepository: Repository<UserSubscription>,
        @InjectRepository(Resume)
        private resumeRepository: Repository<Resume>,
        @InjectRepository(WorkAuthorizationType)
        private workAuthTypeRepository: Repository<WorkAuthorizationType>,
        @InjectRepository(UserWorkAuthorization)
        private userWorkAuthRepository: Repository<UserWorkAuthorization>,
        @InjectRepository(UserWorkAuthSummary)
        private userWorkAuthSummaryRepository: Repository<UserWorkAuthSummary>,
        @InjectRepository(UserTargetRole)
        private userTargetRoleRepository: Repository<UserTargetRole>,
        @InjectRepository(UserTargetCompany)
        private userTargetCompanyRepository: Repository<UserTargetCompany>,
        @InjectRepository(Referral)
        private referralRepository: Repository<Referral>,
        @InjectRepository(UserNotificationPreferences)
        private notifPrefsRepository: Repository<UserNotificationPreferences>,
        private readonly emailNotificationService: EmailNotificationService,
    ) { }

    async createReferralAttributionForUser(userId: number, referralCode?: string): Promise<void> {
        const normalizedReferralCode = referralCode?.trim();
        if (!normalizedReferralCode) return;

        try {
            const user = await this.usersRepository.findOne({ where: { id: userId } });
            if (!user) return;

            const referrer = await this.usersRepository
                .createQueryBuilder('u')
                .where('UPPER(u.referral_code) = UPPER(:referralCode)', { referralCode: normalizedReferralCode })
                .getOne();

            if (!referrer) {
                console.warn(`[Referral] Referral code "${normalizedReferralCode}" not found - no attribution created`);
                return;
            }

            if (referrer.id === user.id) {
                console.warn(`[Referral] Self-referral blocked for user ${user.id}`);
                return;
            }

            const existingReferral = await this.referralRepository.findOne({ where: { referred_user_id: user.id } });
            if (existingReferral) {
                console.log(`[Referral] Attribution already exists for user ${user.id}; skipping duplicate`);
                return;
            }

            const referral = this.referralRepository.create({
                referrer_id: referrer.id,
                referred_user_id: user.id,
                status: ReferralStatus.TRIAL,
                commission_amount: 0,
            });
            await this.referralRepository.save(referral);

            await this.usersRepository.increment({ id: referrer.id }, 'referral_click_count', 1);
            await this.emailNotificationService.sendToUserByTag({
                userId: referrer.id,
                customTag: EmailCustomTags.STUDENT_NEW_REFERRAL_ADDED,
                role: 'STUDENT',
                variables: {
                    referred_user_email: user.email || '',
                },
                eventName: 'referral_code_used',
                entityId: `${referral.id}`,
                featureFlagKey: 'EMAIL_FEATURE_REFERRALS_ENABLED',
            });
            console.log(`[Referral] Attribution created: referrer ${referrer.id} -> user ${user.id} (code: ${normalizedReferralCode})`);
        } catch (refError: any) {
            if (refError?.code === '23505') {
                console.log(`[Referral] Duplicate attribution prevented for user ${userId}`);
                return;
            }
            console.error('[Referral] Failed to create referral attribution:', refError);
        }
    }

    async findOrCreateByClerkId(
        clerkId: string,
        email: string,
        name: string,
        contactNumber?: string,
        referralCode?: string,
        socialFlags?: { is_google?: boolean; is_linkedin?: boolean },
    ): Promise<{ user: User; isNewUser: boolean }> {

        let user = await this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
            relations: ['role', 'subscriptions', 'subscriptions.subscription'],
        });

        let isNewUser = false;
        let linkedExistingUserDuringSync = false;

        // Split name into first and last name
        const nameParts = name.trim().split(' ');
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        if (!user) {

            // Check if a user with this email already exists
            const existingUser = await this.usersRepository.findOne({
                where: { email },
                relations: ['role', 'subscriptions', 'subscriptions.subscription'],
            });

            if (existingUser) {
                console.log(`Found existing user by email. Linking Clerk ID.`);
                // Link the new Clerk ID to the existing user
                existingUser.clerk_user_id = clerkId;
                existingUser.first_name = firstName;
                existingUser.last_name = lastName;
                if (contactNumber) existingUser.contact_number = contactNumber;
                if (socialFlags?.is_google) existingUser.is_google = true;
                if (socialFlags?.is_linkedin) existingUser.is_linkedin = true;
                if (!Number.isFinite(Number(existingUser.commission_percentage)) || Number(existingUser.commission_percentage) <= 0) {
                    existingUser.commission_percentage = 10.00;
                }
                user = await this.usersRepository.save(existingUser);
                linkedExistingUserDuringSync = true;
                // Reload with relations
                user = await this.usersRepository.findOne({
                    where: { id: user.id },
                    relations: ['role', 'subscriptions', 'subscriptions.subscription'],
                }) as User;
                console.log('User updated and linked successfully.');
            } else {
                console.log('Creating new user in database.');
                isNewUser = true;

                // Get default role
                const defaultRole = await this.roleRepository.findOne({ where: { name: 'job seeker' } });
                if (!defaultRole) {
                    throw new Error('Default role "job seeker" not found. Please seed the database.');
                }

                console.log('User Entity Metadata:', {
                    tableName: this.usersRepository.metadata.tableName,
                    schema: this.usersRepository.metadata.schema,
                    database: this.usersRepository.metadata.connection.options.database
                });

                try {
                    user = this.usersRepository.create({
                        clerk_user_id: clerkId,
                        email,
                        first_name: firstName,
                        last_name: lastName,
                        contact_number: contactNumber,
                        role_id: defaultRole.id,
                        onboarding_completed: false,
                        is_google: Boolean(socialFlags?.is_google),
                        is_linkedin: Boolean(socialFlags?.is_linkedin),
                        commission_percentage: 10.00,
                    });
                    console.log('Attempting to save new user:', user);
                    user = await this.usersRepository.save(user);
                    console.log('New user saved successfully. ID:', user.id);

                    // ASSIGN FREE PLAN to new users (subscription_id = 1)
                    // Free plan should be permanent until user upgrades to a paid plan
                    const freePlan = await this.subscriptionRepository.findOne({ 
                        where: { id: 1 } // Always use Free plan (subscription_id = 1)
                    });
                    
                    if (!freePlan) {
                        console.error('[Users] CRITICAL: Free plan (id=1) not found in database!');
                        throw new Error('Free plan not found. Please ensure subscription_id=1 exists in md.subscriptions table.');
                    }
                    
                    if (freePlan) {
                        // TIMESTAMP SYNCHRONIZATION STRATEGY:
                        // Let database set start_date automatically using CURRENT_TIMESTAMP.
                        // This ensures perfect sync with cover letter created_on timestamps,
                        // which also use database CURRENT_TIMESTAMP. If we use JavaScript
                        // new Date() here, timezone conversions create a temporal mismatch
                        // where cover letters appear to be created BEFORE the subscription
                        // started, causing subscription limit checks to fail.
                        //
                        // CORRECT: Do not assign start_date (let database default handle it)
                        // INCORRECT: start_date: new Date() // DO NOT DO THIS
                        const freeEndDate = new Date(Date.now() + freePlan.duration_days * 24 * 60 * 60 * 1000);

                        const userSub = this.userSubscriptionRepository.create({
                            user: user,
                            subscription: freePlan,
                            // start_date will be set automatically by database default
                            end_date: freeEndDate,
                            status: SubscriptionStatus.ACTIVE,
                            trial_active: false, // Free plan is not a trial
                            trial_end_date: null,
                            // Copy limit snapshot from plan
                            max_resumes_download: freePlan.max_resumes_download,
                            max_cover_letters_download: freePlan.max_cover_letters_download,
                            max_jobs_apply: freePlan.max_jobs_apply,
                            max_jobs_tailor: freePlan.max_jobs_tailor,
                            max_ats_checks: freePlan.max_ats_checks,
                            max_job_match: freePlan.max_job_match,
                            max_resumes_build: freePlan.max_resumes_build,
                            // Initialize remaining limits (same as max for new subscription)
                            remaining_resumes_download: freePlan.max_resumes_download,
                            remaining_cover_letters_download: freePlan.max_cover_letters_download,
                            remaining_jobs_apply: freePlan.max_jobs_apply,
                            remaining_jobs_tailor: freePlan.max_jobs_tailor,
                            remaining_ats_checks: freePlan.max_ats_checks,
                            remaining_job_match: freePlan.max_job_match,
                            remaining_resumes_build: freePlan.max_resumes_build,
                        });
                        const savedSub = await this.userSubscriptionRepository.save(userSub);
                        console.log(`[Users] Free plan (id=${freePlan.id}) assigned to new user ${user.id}, duration: ${freePlan.duration_days} days, start: ${savedSub.start_date.toISOString()}, expires: ${freeEndDate.toISOString()}`);
                    }

                    // Create system placeholder resume (non-default) immediately to prevent race conditions
                    // User must explicitly set a default via setDefaultResume endpoint
                    const defaultResume = this.resumeRepository.create({
                        user_id: user.id,
                        is_default: false,
                        headline: 'My Resume',
                        version: 1,
                        resume_origin: 'system_placeholder'
                    });
                    await this.resumeRepository.save(defaultResume);
                    console.log('System placeholder resume created for new user:', user.id);

                    console.log('New user, subscription, and resume transaction complete.');
                } catch (error) {
                    console.error('Error saving user:', error);
                    if (error.code === '23505') { // Unique constraint violation code
                        console.log('User creation race condition detected. Fetching existing user.');
                        user = await this.usersRepository.findOne({
                            where: { clerk_user_id: clerkId },
                            relations: ['role', 'subscriptions', 'subscriptions.subscription'],
                        }) as User;
                        isNewUser = false;
                        console.log('Race condition resolved. Found user ID:', user.id);
                    } else {
                        throw error;
                    }
                }

                // Reload with relations if it was a new user (and we didn't just fetch it in catch block)
                if (isNewUser) {
                    user = await this.usersRepository.findOne({
                        where: { id: user.id },
                        relations: ['role', 'subscriptions', 'subscriptions.subscription'],
                    }) as User;
                }
            }
        } else {
            console.log('User already exists in database.');
            if (!Number.isFinite(Number(user.commission_percentage)) || Number(user.commission_percentage) <= 0) {
                user.commission_percentage = 10.00;
                await this.usersRepository.save(user);
                console.log('User commission percentage normalized to default 10.00.');
            }
            if (contactNumber && !user.contact_number) {
                // Update contact number if it was missing
                user.contact_number = contactNumber;
                await this.usersRepository.save(user);
                console.log('User contact number updated.');
            }

            if ((socialFlags?.is_google && !user.is_google) || (socialFlags?.is_linkedin && !user.is_linkedin)) {
                if (socialFlags?.is_google) user.is_google = true;
                if (socialFlags?.is_linkedin) user.is_linkedin = true;
                await this.usersRepository.save(user);
                console.log('User social auth flags updated from Clerk provider data.');
            }

            // Check if user has any subscriptions
            if (!user.subscriptions || user.subscriptions.length === 0) {
                console.log('User exists but has no subscription. Assigning free plan.');
                // ASSIGN FREE PLAN to existing users without subscription (subscription_id = 1)
                // Use ID instead of name for consistency with new user flow
                const freePlan = await this.subscriptionRepository.findOne({ 
                    where: { id: 1 } // Always use Free plan (subscription_id = 1)
                });
                
                if (!freePlan) {
                    console.error('[Users] CRITICAL: Free plan (id=1) not found in database!');
                    throw new Error('Free plan not found. Please ensure subscription_id=1 exists in md.subscriptions table.');
                }
                
                if (freePlan) {
                    // TIMESTAMP SYNCHRONIZATION STRATEGY:
                    // Let database set start_date automatically using CURRENT_TIMESTAMP.
                    // This ensures perfect sync with cover letter created_on timestamps,
                    // which also use database CURRENT_TIMESTAMP. If we use JavaScript
                    // new Date() here, timezone conversions create a temporal mismatch
                    // where cover letters appear to be created BEFORE the subscription
                    // started, causing subscription limit checks to fail.
                    //
                    // CORRECT: Do not assign start_date (let database default handle it)
                    // INCORRECT: start_date: new Date() // DO NOT DO THIS
                    const freeEndDate = new Date(Date.now() + freePlan.duration_days * 24 * 60 * 60 * 1000);

                    const userSub = this.userSubscriptionRepository.create({
                        user: user,
                        subscription: freePlan,
                        // start_date will be set automatically by database default
                        end_date: freeEndDate,
                        status: SubscriptionStatus.ACTIVE,
                        trial_active: false, // Free plan is not a trial
                        trial_end_date: null,
                        // Copy limit snapshot from plan
                        max_resumes_download: freePlan.max_resumes_download,
                        max_cover_letters_download: freePlan.max_cover_letters_download,
                        max_jobs_apply: freePlan.max_jobs_apply,
                        max_jobs_tailor: freePlan.max_jobs_tailor,
                        max_ats_checks: freePlan.max_ats_checks,
                        max_job_match: freePlan.max_job_match,
                        max_resumes_build: freePlan.max_resumes_build,
                        // Initialize remaining limits (same as max for new subscription)
                        remaining_resumes_download: freePlan.max_resumes_download,
                        remaining_cover_letters_download: freePlan.max_cover_letters_download,
                        remaining_jobs_apply: freePlan.max_jobs_apply,
                        remaining_jobs_tailor: freePlan.max_jobs_tailor,
                        remaining_ats_checks: freePlan.max_ats_checks,
                        remaining_job_match: freePlan.max_job_match,
                        remaining_resumes_build: freePlan.max_resumes_build,
                    });
                    const savedSub = await this.userSubscriptionRepository.save(userSub);
                    console.log(`[Users] Free plan (id=${freePlan.id}) assigned to existing user without subscription. User ID: ${user.id}, duration: ${freePlan.duration_days} days, start: ${savedSub.start_date.toISOString()}, expires: ${freeEndDate.toISOString()}`);

                    // Reload user to include the new subscription
                    user = await this.usersRepository.findOne({
                        where: { id: user.id },
                        relations: ['role', 'subscriptions', 'subscriptions.subscription'],
                    }) as User;
                }
            }

            // Check if existing user has any resumes
            const resumeCount = await this.resumeRepository.count({ where: { user_id: user.id } });
            if (resumeCount === 0) {
                console.log('Existing user has no resume. Creating system placeholder.');
                const defaultResume = this.resumeRepository.create({
                    user_id: user.id,
                    is_default: false,
                    headline: 'My Resume',
                    version: 1,
                    resume_origin: 'system_placeholder'
                });
                await this.resumeRepository.save(defaultResume);
            }
        }

        // Attribution should happen for first-time registrations in both paths:
        // 1) fully new user row, 2) existing email row linked to Clerk for first sync.
        if (referralCode && (isNewUser || linkedExistingUserDuringSync)) {
            await this.createReferralAttributionForUser(user.id, referralCode);
        }

        if (isNewUser) {
            try {
                await this.emailNotificationService.sendToUserByTag({
                    userId: user.id,
                    customTag: EmailCustomTags.STUDENT_WELCOME,
                    role: 'STUDENT',
                    eventName: 'user_registered',
                    entityId: `${user.id}`,
                    featureFlagKey: 'EMAIL_FEATURE_USERS_ENABLED',
                });

                await this.emailNotificationService.sendToAdminsByTag({
                    customTag: EmailCustomTags.ADMIN_NEW_USER_REGISTERED,
                    role: 'ADMIN',
                    variables: {
                        new_user_email: user.email || '',
                    },
                    eventName: 'user_registered',
                    entityId: `${user.id}`,
                    featureFlagKey: 'EMAIL_FEATURE_USERS_ENABLED',
                });
            } catch (error: any) {
                this.logger.warn(
                    `Failed to enqueue registration emails for user ${user.id}: ${error?.message || error}`,
                );
            }
        }

        return { user, isNewUser };
    }

    async findByClerkId(clerkId: string) {
        return this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
            relations: [
                'role',
                'subscriptions',
                'subscriptions.subscription',
                'resumes',
                'resumes.profile_skills',
                'resumes.profile_skills.skill'
            ],
        });
    }

    /**
     * Find user by Clerk ID including inactive users
     * This method is useful for admin operations where you need to access inactive user data
     */
    async findByClerkIdIncludingInactive(clerkId: string) {
        return this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
            relations: [
                'role',
                'subscriptions',
                'subscriptions.subscription',
                'resumes',
                'resumes.profile_skills',
                'resumes.profile_skills.skill'
            ],
        });
    }

    async findRoleByClerkId(clerkId: string) {
        return this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
            relations: ['role'],
        });
    }

    private parseDbBoolean(value: unknown): boolean | null {
        if (typeof value === 'boolean') return value;
        if (typeof value === 'number') return value !== 0;
        if (typeof value === 'string') {
            const normalized = value.trim().toLowerCase();
            if (['true', 't', '1', 'yes', 'y'].includes(normalized)) return true;
            if (['false', 'f', '0', 'no', 'n'].includes(normalized)) return false;
        }
        return null;
    }

    async isConsultantAccountEnabled(userId: number, roleName?: string | null): Promise<boolean> {
        const normalizedRole = String(roleName || '').trim().toLowerCase();
        if (normalizedRole !== 'consultant') {
            return true;
        }

        const numericUserId = Number(userId);
        if (!Number.isFinite(numericUserId) || numericUserId <= 0) {
            return true;
        }

        const rows: Array<{ is_available: unknown }> = await this.usersRepository.query(
            `
            SELECT is_available
            FROM cp.consultant_profiles
            WHERE consultant_id = $1
            ORDER BY updated_on DESC NULLS LAST, id DESC
            LIMIT 1
            `,
            [numericUserId],
        );

        if (!rows.length) {
            // Legacy consultant rows may not have a profile yet; treat as enabled.
            return true;
        }

        const parsedAvailability = this.parseDbBoolean(rows[0]?.is_available);
        return parsedAvailability !== false;
    }

    async findBasicByClerkId(clerkId: string) {
        return this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
            select: ['id', 'clerk_user_id', 'email'],
        });
    }

    async findById(id: number) {
        return this.usersRepository.findOne({ where: { id } });
    }

    async updateDefaultResumeTemplate(userId: number, templateId: number | null): Promise<User> {
        const user = await this.usersRepository.findOne({ where: { id: userId } });
        if (!user) {
            throw new NotFoundException('User not found');
        }

        user.default_resume_template_id = templateId;
        await this.usersRepository.save(user);

        return user;
    }

    async updateDefaultCoverLetterTemplate(userId: number, templateId: number | null): Promise<User> {
        const user = await this.usersRepository.findOne({ where: { id: userId } });
        if (!user) {
            throw new NotFoundException('User not found');
        }

        user.default_clt_id = templateId;
        await this.usersRepository.save(user);

        return user;
    }

    private normalizeIanaTimeZone(value: unknown): string {
        if (typeof value !== 'string') return '';
        const raw = value.trim();
        if (!raw) return '';

        try {
            const formatter = new Intl.DateTimeFormat('en-US', { timeZone: raw });
            return formatter.resolvedOptions().timeZone || raw;
        } catch {
            return '';
        }
    }

    async saveUserTimeZoneById(userId: number, timeZoneInput?: string): Promise<void> {
        const normalized = this.normalizeIanaTimeZone(timeZoneInput);
        if (!normalized || !Number.isFinite(Number(userId))) return;
        await this.persistOnboardingIntentAndTimeZone(userId, { timeZone: normalized });
    }

    async saveUserTimeZoneByClerkId(clerkId: string, timeZoneInput?: string): Promise<void> {
        const normalized = this.normalizeIanaTimeZone(timeZoneInput);
        if (!normalized) return;

        const user = await this.usersRepository.findOne({ where: { clerk_user_id: clerkId } });
        if (!user) return;

        await this.persistOnboardingIntentAndTimeZone(user.id, { timeZone: normalized });
    }

    private async persistOnboardingIntentAndTimeZone(userId: number, payload: any): Promise<void> {
        const jobIntent = typeof payload?.jobIntent === 'string' ? payload.jobIntent.trim() : '';
        const timeZone = this.normalizeIanaTimeZone(
            payload?.timeZone ?? payload?.timezone ?? payload?.time_zone,
        );
        const hasExplicitIntentBooleans =
            typeof payload?.isActivelyLooking === 'boolean'
            || typeof payload?.isExploringOpportunities === 'boolean'
            || typeof payload?.notLookingRightNow === 'boolean';

        if (!jobIntent && !timeZone && !hasExplicitIntentBooleans) {
            return;
        }

        const rows: Array<{ column_name: string }> = await this.usersRepository.query(
            `
            SELECT column_name
            FROM information_schema.columns
            WHERE table_schema = 'cp'
              AND table_name = 'users'
              AND column_name IN (
                'is_actively_looking',
                'is_exploring_opportunities',
                'not_looking_right_now',
                'time_zone',
                'timezone'
              )
            `,
        );

        const availableColumns = new Set(rows.map((row) => row.column_name));
        const updateFragments: string[] = [];
        const params: any[] = [];

        const addSet = (column: string, value: any) => {
            params.push(value);
            updateFragments.push(`${column} = $${params.length}`);
        };

        if (jobIntent || hasExplicitIntentBooleans) {
            const normalizedIntent = jobIntent.toLowerCase();
            const derivedIsActivelyLooking = normalizedIntent === 'actively_applying';
            const derivedIsExploring = normalizedIntent === 'exploring';
            const derivedIsNotLooking = normalizedIntent === 'not_looking' || normalizedIntent === 'not_looking_right_now';

            const isActivelyLooking = typeof payload?.isActivelyLooking === 'boolean'
                ? payload.isActivelyLooking
                : derivedIsActivelyLooking;
            const isExploring = typeof payload?.isExploringOpportunities === 'boolean'
                ? payload.isExploringOpportunities
                : derivedIsExploring;
            const isNotLooking = typeof payload?.notLookingRightNow === 'boolean'
                ? payload.notLookingRightNow
                : derivedIsNotLooking;

            if (availableColumns.has('is_actively_looking')) {
                addSet('is_actively_looking', isActivelyLooking);
            }
            if (availableColumns.has('is_exploring_opportunities')) {
                addSet('is_exploring_opportunities', isExploring);
            }
            if (availableColumns.has('not_looking_right_now')) {
                addSet('not_looking_right_now', isNotLooking);
            }
        }

        if (timeZone) {
            if (availableColumns.has('time_zone')) {
                addSet('time_zone', timeZone);
            }
            if (availableColumns.has('timezone')) {
                addSet('timezone', timeZone);
            }
        }

        if (updateFragments.length === 0) {
            return;
        }

        params.push(userId);
        await this.usersRepository.query(
            `UPDATE cp.users SET ${updateFragments.join(', ')} WHERE id = $${params.length}`,
            params,
        );
    }

    async findByEmail(email: string) {
        return this.usersRepository.findOne({
            where: { email },
            relations: ['role', 'subscriptions', 'subscriptions.subscription'],
        });
    }

    async completeOnboarding(
        clerkId: string,
        email?: string,
        name?: string,
        contactNumber?: string,
        socialFlags?: { is_google?: boolean; is_linkedin?: boolean },
    ): Promise<User> {
        let user = await this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
        });

        if (!user) {
            if (email && name) {
                console.log('User not found during onboarding completion. Creating user...');
                const result = await this.findOrCreateByClerkId(clerkId, email, name, contactNumber, undefined, socialFlags);
                user = result.user;
            } else {
                throw new Error('User not found and cannot create without email and name');
            }
        }

        user.onboarding_completed = true;
        return this.usersRepository.save(user);
    }

    async updateProfile(clerkId: string, data: Partial<User> & { about?: string }): Promise<User> {
        const user = await this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
        });

        if (!user) {
            throw new Error('User not found');
        }

        // Extract 'about' from data — it now saves to cp.users.about
        const { about, ...userData } = data;

        // Apply updates to User
        Object.assign(user, userData);

        // Save about directly on the user entity
        if (about !== undefined) {
            user.about = about;
        }

        await this.usersRepository.save(user);

        return this.findByClerkId(clerkId) as Promise<User>;
    }

    private normalizeDateOnly(value: unknown, fieldName: string): Date | null {
        if (value === null || value === undefined) {
            return null;
        }

        if (value instanceof Date) {
            if (Number.isNaN(value.getTime())) {
                throw new BadRequestException(`${fieldName} must be a valid date`);
            }

            return new Date(
                Date.UTC(
                    value.getUTCFullYear(),
                    value.getUTCMonth(),
                    value.getUTCDate(),
                ),
            );
        }

        if (typeof value !== 'string') {
            throw new BadRequestException(`${fieldName} must be in YYYY-MM-DD format`);
        }

        const trimmed = value.trim();
        if (!trimmed) {
            return null;
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
            throw new BadRequestException(`${fieldName} must be in YYYY-MM-DD format`);
        }

        const parsed = new Date(`${trimmed}T00:00:00.000Z`);
        if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
            throw new BadRequestException(`${fieldName} must be a valid date`);
        }

        return parsed;
    }

    async saveWorkAuth(clerkId: string, payload: any): Promise<void> {
        const user = await this.usersRepository.findOne({ where: { clerk_user_id: clerkId } });
        if (!user) {
            throw new NotFoundException('User not found');
        }

        const safePayload = payload && typeof payload === 'object' && !Array.isArray(payload)
            ? payload
            : {};

        const normalizedStartDate = this.normalizeDateOnly(safePayload.startDate, 'startDate');
        const normalizedExpiryDate = this.normalizeDateOnly(safePayload.expiryDate, 'expiryDate');

        if (
            normalizedStartDate
            && normalizedExpiryDate
            && normalizedExpiryDate.getTime() < normalizedStartDate.getTime()
        ) {
            throw new BadRequestException('expiryDate must be after startDate');
        }

        await this.persistOnboardingIntentAndTimeZone(user.id, safePayload);

        // Update location fields on cp.users — store city/state/country separately, no location column
        if (safePayload.location) {
            const loc = safePayload.location;
            // Geoapify provides city/state/country directly; if missing, try to parse from formatted string
            let city = loc.city ?? null;
            let state = loc.state ?? null;
            let country = loc.country ?? null;

            // Fallback: parse "City, State, Country" from formatted string
            if (!city && !state && !country && loc.formatted) {
                const parts = loc.formatted.split(',').map((p: string) => p.trim()).filter(Boolean);
                if (parts.length >= 3) {
                    city = parts[0];
                    state = parts[1];
                    country = parts[parts.length - 1];
                } else if (parts.length === 2) {
                    city = parts[0];
                    country = parts[1];
                } else if (parts.length === 1) {
                    country = parts[0];
                }
            }

            if (city !== null) user.city = city;
            if (state !== null) user.state = state;
            if (country !== null) user.country = country;
            await this.usersRepository.save(user);
        }

        // Delete existing work authorizations for the user
        await this.userWorkAuthRepository.delete({ user_id: user.id });

        const normalizeVisaToken = (value: string) =>
            String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

        const selectedStatuses: string[] = Array.isArray(safePayload.visaStatuses)
            ? safePayload.visaStatuses.map((v: any) => String(v).trim()).filter(Boolean)
            : [];

        const providedTypeIds: number[] =
            (Array.isArray(safePayload.visaTypeIds) ? safePayload.visaTypeIds : [])
                .map((id: any) => Number(id))
                .filter((id: number) => Number.isFinite(id) && id > 0);

        const resolvedTypeIds: number[] = [];

        // Match string statuses to type IDs (supports mixed payloads with IDs plus custom labels like "Other - ...").
        if (selectedStatuses.length > 0) {
            const typeRows = await this.workAuthTypeRepository
                .createQueryBuilder('wat')
                .select('wat.id', 'id')
                .addSelect('wat.name', 'name')
                .addSelect('wat.code', 'code')
                .getRawMany<{ id: string; name: string; code: string | null }>();

            const otherTypeId = typeRows.find((row) =>
                normalizeVisaToken(row.name || '') === normalizeVisaToken('Other')
                || normalizeVisaToken(row.code || '') === normalizeVisaToken('Other'),
            )?.id;

            selectedStatuses.forEach((status, index) => {
                const token = normalizeVisaToken(status);
                const match = typeRows.find((row) => {
                    const nameToken = normalizeVisaToken(row.name || '');
                    const codeToken = normalizeVisaToken(row.code || '');
                    if (!token) return false;
                    return nameToken === token
                        || codeToken === token
                        || (nameToken && (nameToken.includes(token) || token.includes(nameToken)))
                        || (codeToken && (codeToken.includes(token) || token.includes(codeToken)));
                });

                if (match?.id) {
                    resolvedTypeIds.push(Number(match.id));
                    return;
                }

                const fallbackProvidedId = providedTypeIds[index];
                if (fallbackProvidedId) {
                    resolvedTypeIds.push(fallbackProvidedId);
                    return;
                }

                if (otherTypeId) {
                    resolvedTypeIds.push(Number(otherTypeId));
                }
            });
        }

        if (resolvedTypeIds.length === 0) {
            resolvedTypeIds.push(...providedTypeIds);
        }

        for (const waTypeId of resolvedTypeIds) {
            // Determine whether this type is "Other" so we can store the custom name
            const isOtherType = await this.workAuthTypeRepository
                .createQueryBuilder('wat')
                .where('wat.id = :id', { id: waTypeId })
                .getOne()
                .then(row => row ? (row.name || '').toLowerCase().includes('other') : false)
                .catch(() => false);

            const customTypeName = isOtherType && safePayload.customTypeName
                ? String(safePayload.customTypeName).trim().slice(0, 255) || null
                : null;

            const waRow = this.userWorkAuthRepository.create({
                user_id: user.id,
                wa_type_id: waTypeId,
                start_date: normalizedStartDate,
                end_date: normalizedExpiryDate,
                is_active: true,
                source: 'onboarding',
                custom_type_name: customTypeName,
            });
            await this.userWorkAuthRepository.save(waRow);
        }

        // Upsert user_work_auth_summary
        const existingSummary = await this.userWorkAuthSummaryRepository.findOne({ where: { user_id: user.id } });
        if (existingSummary) {
            existingSummary.location_text = safePayload.location?.formatted ?? null;
            existingSummary.needs_sponsorship = safePayload.requiresH1bSponsorship ?? false;
            existingSummary.sponsorship_timeline = safePayload.sponsorshipTimeline ?? existingSummary.sponsorship_timeline ?? null;
            existingSummary.has_valid_work_auth = (resolvedTypeIds.length > 0);
            existingSummary.earliest_expiry_date = normalizedExpiryDate;
            await this.userWorkAuthSummaryRepository.save(existingSummary);
        } else {
            const summary = this.userWorkAuthSummaryRepository.create({
                user_id: user.id,
                location_text: safePayload.location?.formatted ?? null,
                needs_sponsorship: safePayload.requiresH1bSponsorship ?? false,
                sponsorship_timeline: safePayload.sponsorshipTimeline ?? null,
                has_valid_work_auth: (resolvedTypeIds.length > 0),
                earliest_expiry_date: normalizedExpiryDate,
            });
            await this.userWorkAuthSummaryRepository.save(summary);
        }
    }

    async savePreferences(clerkId: string, payload: any): Promise<void> {
        const user = await this.usersRepository.findOne({ where: { clerk_user_id: clerkId } });
        if (!user) {
            throw new NotFoundException('User not found');
        }

        await this.persistOnboardingIntentAndTimeZone(user.id, payload);

        // Delete and re-insert target roles
        await this.userTargetRoleRepository.delete({ user_id: user.id });
        const roles: Array<{ id?: number | null; name: string }> = payload.roles ?? [];
        for (let i = 0; i < roles.length; i++) {
            const role = roles[i];
            const roleRow = this.userTargetRoleRepository.create({
                user_id: user.id,
                job_role_id: role.id ?? null,
                role_text: role.name,
                position: i,
            });
            await this.userTargetRoleRepository.save(roleRow);
        }

        // Delete and re-insert target companies
        await this.userTargetCompanyRepository.delete({ user_id: user.id });
        const companies: Array<{ id?: number | null; name: string }> = payload.companies ?? [];
        for (let i = 0; i < companies.length; i++) {
            const company = companies[i];
            const companyRow = this.userTargetCompanyRepository.create({
                user_id: user.id,
                company_id: company.id ?? null,
                company_name: company.name,
                position: i,
            });
            await this.userTargetCompanyRepository.save(companyRow);
        }
    }

    async getNotificationPreferences(userId: number): Promise<UserNotificationPreferences> {
        let prefs = await this.notifPrefsRepository.findOne({ where: { user_id: userId } });
        if (!prefs) {
            prefs = this.notifPrefsRepository.create({ user_id: userId });
            await this.notifPrefsRepository.save(prefs);
        }
        return prefs;
    }

    async updateNotificationPreferences(
        userId: number,
        updates: Partial<Pick<UserNotificationPreferences, 'email_notifications' | 'weekly_reports' | 'consultation_alerts' | 'marketing_emails'>>,
    ): Promise<UserNotificationPreferences> {
        let prefs = await this.notifPrefsRepository.findOne({ where: { user_id: userId } });
        if (!prefs) {
            prefs = this.notifPrefsRepository.create({ user_id: userId });
        }
        Object.assign(prefs, updates);
        return this.notifPrefsRepository.save(prefs);
    }
}
