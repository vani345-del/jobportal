import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { Subscription } from './entities/subscription.entity';
import { UserSubscription, SubscriptionStatus } from './entities/user-subscription.entity';
import { Resume } from '../profile/entities/resume.entity';
import { Referral, ReferralStatus } from './entities/referral.entity';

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
                        commission_percentage: 10, // Default 10% commission for all users
                    });
                    console.log('Attempting to save new user:', user);
                    user = await this.usersRepository.save(user);
                    console.log('New user saved successfully. ID:', user.id, 'Commission:', user.commission_percentage);

                    // Assign default free subscription (check if not already exists)
                    const existingSubscription = await this.userSubscriptionRepository.findOne({
                        where: { user: { id: user.id } }
                    });

                    if (!existingSubscription) {
                        const freeSub = await this.subscriptionRepository.findOne({ where: { name: 'free' } });
                        if (freeSub) {
                            // Look up referrer and calculate referral amount if referral code provided
                            let referrerId: string | null = null;
                            let referralAmount: number | null = null;

                            if (referralCode) {
                                const referrer = await this.usersRepository.findOne({
                                    where: { referral_code: referralCode }
                                });
                                if (referrer && referrer.id !== user.id) {
                                    referrerId = referrer.id.toString();
                                    // Calculate commission based on subscription price and referrer's commission percentage
                                    const commissionPercentage = referrer.commission_percentage || 10;
                                    referralAmount = (Number(freeSub.price) * commissionPercentage) / 100;
                                    console.log(`[UsersService] Referrer found: ${referrerId}, commission: ${commissionPercentage}%, amount: ${referralAmount}`);
                                }
                            }

                            const userSub = this.userSubscriptionRepository.create({
                                user: { id: user.id },
                                subscription: { id: freeSub.id },
                                start_date: new Date(),
                                end_date: new Date(Date.now() + freeSub.duration_days * 24 * 60 * 60 * 1000),
                                status: SubscriptionStatus.ACTIVE,
                                referrer_id: referrerId,
                                referral_amount: referralAmount,
                            });
                            const savedUserSub = await this.userSubscriptionRepository.save(userSub);
                            console.log('Subscription saved for user:', user.id, 'with referrer_id:', referrerId, 'referral_amount:', referralAmount);

                            // Create referral attribution if referral code provided
                            // Pass the subscription PLAN ID (freeSub.id), not the user_subscription record ID
                            if (referralCode) {
                                console.log('[UsersService] Creating referral attribution with subscription plan ID:', freeSub.id);
                                try {
                                    await this.createReferralAttribution(user.id, referralCode, freeSub.id);
                                } catch (referralError) {
                                    // Log error but don't crash user creation
                                    console.error('[UsersService] Referral attribution failed but user creation will continue:', referralError.message);
                                }
                            }
                        }
                    } else {
                        console.log('User already has a subscription, skipping creation');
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
                    try {
                        const userSub = this.userSubscriptionRepository.create({
                            user_id: user.id,
                            subscription_id: freeSub.id,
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
                    } catch (error) {
                        // Log but don't throw - subscription might already exist from concurrent request
                        console.log(`[Users] Subscription creation failed (might already exist): ${error.message}`);
                    }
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

        // Extract 'about' field separately (it goes to Resume, not User)
        const { about, ...userData } = data;

        // Apply updates to User (excluding 'about')
        console.log('DEBUG updateProfile - userData (without about):', userData);
        Object.assign(user, userData);
        const savedUser = await this.usersRepository.save(user);

        // Update Resume 'about' if provided
        if (about !== undefined) {
            console.log('DEBUG updateProfile - Saving about to Resume:', about);
            let resume = await this.resumeRepository.findOne({
                where: { user_id: user.id, is_default: true }
            });

            if (!resume) {
                // If no default resume, find any resume or create one
                resume = await this.resumeRepository.findOne({
                    where: { user_id: user.id }
                });

                if (!resume) {
                    console.log('DEBUG updateProfile - Creating new resume with about');
                    resume = this.resumeRepository.create({
                        user: user,
                        is_default: true,
                        about: about
                    });
                } else {
                    console.log('DEBUG updateProfile - Updating existing resume (non-default) with about');
                    resume.about = about;
                }
            } else {
                console.log('DEBUG updateProfile - Updating default resume with about');
                resume.about = about;
            }
            const savedResume = await this.resumeRepository.save(resume);
            console.log('DEBUG updateProfile - Resume saved, about value:', savedResume.about);
        }

        return this.findByClerkId(clerkId) as Promise<User>;
    }

    private async createReferralAttribution(newUserId: number, referralCode: string, subscriptionId?: number): Promise<void> {
        try {
            console.log(`[createReferralAttribution] Starting - newUserId: ${newUserId}, referralCode: ${referralCode}, subscriptionId: ${subscriptionId}`);

            // Find referrer by referral code
            const referrer = await this.usersRepository.findOne({
                where: { referral_code: referralCode }
            });

            if (!referrer) {
                console.error(`[createReferralAttribution] VALIDATION FAILED: Referral code ${referralCode} not found in database`);
                return;
            }

            console.log(`[createReferralAttribution] Found referrer: User ID ${referrer.id}`);

            // Prevent self-referral
            if (referrer.id === newUserId) {
                console.error(`[createReferralAttribution] VALIDATION FAILED: Self-referral attempted by user ${newUserId}`);
                return;
            }

            // Check if referral already exists (prevent duplicates)
            const existingReferral = await this.referralRepository.findOne({
                where: { referred_user_id: newUserId }
            });

            if (existingReferral) {
                console.warn(`[createReferralAttribution] VALIDATION FAILED: Referral already exists for user ${newUserId}`);
                return;
            }

            // Create referral record with TRIAL status and subscription_id
            const referral = this.referralRepository.create({
                referrer_id: referrer.id,
                referred_user_id: newUserId,
                status: ReferralStatus.TRIAL,
                commission_amount: 0,
                subscription_id: subscriptionId || null
            });

            console.log('[createReferralAttribution] Saving referral record:', referral);
            const savedReferral = await this.referralRepository.save(referral);
            console.log(`[createReferralAttribution] SUCCESS: Referral created - User ${newUserId} referred by User ${referrer.id}`, savedReferral);

            // Increment referrer's click count after successful registration
            referrer.referral_click_count = (referrer.referral_click_count || 0) + 1;
            await this.usersRepository.save(referrer);
            console.log(`[createReferralAttribution] Incremented click count for referrer ${referrer.id} to ${referrer.referral_click_count}`);

            // Verify it was saved by querying it back
            const verifyReferral = await this.referralRepository.findOne({
                where: { referred_user_id: newUserId }
            });
            console.log('[createReferralAttribution] Verification query result:', verifyReferral);
        } catch (error) {
            console.error('[createReferralAttribution] ERROR:', error);
            // Don't throw - log the error but allow user creation to continue
            console.error('[createReferralAttribution] Referral attribution failed, but this should not block user creation');
        }
    }
}
