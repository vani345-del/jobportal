import { Injectable, NotFoundException } from '@nestjs/common';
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

@Injectable()
export class UsersService {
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
    ) { }

    async findOrCreateByClerkId(clerkId: string, email: string, name: string, contactNumber?: string, referralCode?: string): Promise<{ user: User; isNewUser: boolean }> {

        let user = await this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
            relations: ['role', 'subscriptions', 'subscriptions.subscription'],
        });

        let isNewUser = false;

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
                user = await this.usersRepository.save(existingUser);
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
                    });
                    console.log('Attempting to save new user:', user);
                    user = await this.usersRepository.save(user);
                    console.log('New user saved successfully. ID:', user.id);

                    // Assign default free subscription
                    const freeSub = await this.subscriptionRepository.findOne({ where: { name: 'free' } });
                    if (freeSub) {
                        const userSub = this.userSubscriptionRepository.create({
                            user: user,
                            subscription: freeSub,
                            start_date: new Date(),
                            end_date: new Date(Date.now() + freeSub.duration_days * 24 * 60 * 60 * 1000),
                            status: SubscriptionStatus.ACTIVE,
                        });
                        await this.userSubscriptionRepository.save(userSub);
                        console.log('Subscription saved for user:', user.id);
                    }

                    // Create default resume immediately to prevent race conditions
                    const defaultResume = this.resumeRepository.create({
                        user_id: user.id,
                        is_default: true,
                        headline: 'My Resume',
                        version: 1
                    });
                    await this.resumeRepository.save(defaultResume);
                    console.log('Default resume created for new user:', user.id);

                    // Create referral attribution if a referral code was provided
                    if (referralCode) {
                        try {
                            const referrer = await this.usersRepository.findOne({ where: { referral_code: referralCode } });
                            if (referrer && referrer.id !== user.id) {
                                // Check no existing referral record for this user
                                const existingReferral = await this.referralRepository.findOne({ where: { referred_user_id: user.id } });
                                if (!existingReferral) {
                                    const referral = this.referralRepository.create({
                                        referrer_id: referrer.id,
                                        referred_user_id: user.id,
                                        status: ReferralStatus.TRIAL,
                                        commission_amount: 0,
                                    });
                                    await this.referralRepository.save(referral);
                                    // Increment referrer's click count
                                    await this.usersRepository.increment({ id: referrer.id }, 'referral_click_count', 1);
                                    console.log(`[Referral] Attribution created: referrer ${referrer.id} → new user ${user.id} (code: ${referralCode})`);
                                }
                            } else if (!referrer) {
                                console.warn(`[Referral] Referral code "${referralCode}" not found — no attribution created`);
                            }
                        } catch (refError) {
                            // Don't fail user creation if referral attribution fails
                            console.error('[Referral] Failed to create referral attribution:', refError);
                        }
                    }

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
            if (contactNumber && !user.contact_number) {
                // Update contact number if it was missing
                user.contact_number = contactNumber;
                await this.usersRepository.save(user);
                console.log('User contact number updated.');
            }

            // Check if user has any subscriptions
            if (!user.subscriptions || user.subscriptions.length === 0) {
                console.log('User exists but has no subscription. Assigning default free subscription.');
                const freeSub = await this.subscriptionRepository.findOne({ where: { name: 'free' } });
                if (freeSub) {
                    const userSub = this.userSubscriptionRepository.create({
                        user: user,
                        subscription: freeSub,
                        start_date: new Date(),
                        end_date: new Date(Date.now() + freeSub.duration_days * 24 * 60 * 60 * 1000),
                        status: SubscriptionStatus.ACTIVE,
                    });
                    await this.userSubscriptionRepository.save(userSub);
                    console.log('Default free subscription assigned to existing user.');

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
                console.log('Existing user has no resume. Creating default resume.');
                const defaultResume = this.resumeRepository.create({
                    user_id: user.id,
                    is_default: true,
                    headline: 'My Resume',
                    version: 1
                });
                await this.resumeRepository.save(defaultResume);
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

    async findById(id: number) {
        return this.usersRepository.findOne({ where: { id } });
    }

    async findByEmail(email: string) {
        return this.usersRepository.findOne({
            where: { email },
            relations: ['role', 'subscriptions', 'subscriptions.subscription'],
        });
    }

    async completeOnboarding(clerkId: string, email?: string, name?: string, contactNumber?: string): Promise<User> {
        let user = await this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
        });

        if (!user) {
            if (email && name) {
                console.log('User not found during onboarding completion. Creating user...');
                const result = await this.findOrCreateByClerkId(clerkId, email, name, contactNumber);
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

    async saveWorkAuth(clerkId: string, payload: any): Promise<void> {
        const user = await this.usersRepository.findOne({ where: { clerk_user_id: clerkId } });
        if (!user) {
            throw new NotFoundException('User not found');
        }

        // Update location fields on cp.users
        if (payload.location) {
            user.location = payload.location.formatted ?? user.location;
            user.city = payload.location.city ?? user.city;
            user.state = payload.location.state ?? user.state;
            user.country = payload.location.country ?? user.country;
            await this.usersRepository.save(user);
        }

        // Delete existing work authorizations for the user
        await this.userWorkAuthRepository.delete({ user_id: user.id });

        // Insert new work authorization rows for each matched visa status
        const visaStatuses: string[] = payload.visaStatuses ?? [];
        for (const visaStatus of visaStatuses) {
            const waType = await this.workAuthTypeRepository
                .createQueryBuilder('wat')
                .where('LOWER(wat.name) = LOWER(:name)', { name: visaStatus })
                .getOne();

            if (waType) {
                const waRow = this.userWorkAuthRepository.create({
                    user_id: user.id,
                    wa_type_id: waType.id,
                    start_date: payload.startDate ?? null,
                    end_date: payload.expiryDate ?? null,
                    is_active: true,
                    source: 'onboarding',
                });
                await this.userWorkAuthRepository.save(waRow);
            }
        }

        // Upsert user_work_auth_summary
        const existingSummary = await this.userWorkAuthSummaryRepository.findOne({ where: { user_id: user.id } });
        if (existingSummary) {
            existingSummary.location_text = payload.location?.formatted ?? null;
            existingSummary.needs_sponsorship = payload.requiresH1bSponsorship ?? false;
            existingSummary.has_valid_work_auth = (visaStatuses.length > 0);
            existingSummary.earliest_expiry_date = payload.expiryDate ?? null;
            await this.userWorkAuthSummaryRepository.save(existingSummary);
        } else {
            const summary = this.userWorkAuthSummaryRepository.create({
                user_id: user.id,
                location_text: payload.location?.formatted ?? null,
                needs_sponsorship: payload.requiresH1bSponsorship ?? false,
                has_valid_work_auth: (visaStatuses.length > 0),
                earliest_expiry_date: payload.expiryDate ?? null,
            });
            await this.userWorkAuthSummaryRepository.save(summary);
        }
    }

    async savePreferences(clerkId: string, payload: any): Promise<void> {
        const user = await this.usersRepository.findOne({ where: { clerk_user_id: clerkId } });
        if (!user) {
            throw new NotFoundException('User not found');
        }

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
}
