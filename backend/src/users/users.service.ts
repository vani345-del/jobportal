import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { Subscription } from './entities/subscription.entity';
import { UserSubscription, SubscriptionStatus } from './entities/user-subscription.entity';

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
    ) { }

    async findOrCreateByClerkId(clerkId: string, email: string, name: string, contactNumber?: string): Promise<{ user: User; isNewUser: boolean }> {
        console.log(`Checking database for clerkId: ${clerkId}`);
        let user = await this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
            relations: ['role', 'subscriptions', 'subscriptions.subscription'],
        });

        let isNewUser = false;

        if (!user) {
            console.log(`User not found by Clerk ID. Checking email: ${email}`);
            // Check if a user with this email already exists
            const existingUser = await this.usersRepository.findOne({
                where: { email },
                relations: ['role', 'subscriptions', 'subscriptions.subscription'],
            });

            if (existingUser) {
                console.log(`Found existing user by email. Linking Clerk ID.`);
                // Link the new Clerk ID to the existing user
                existingUser.clerk_user_id = clerkId;
                existingUser.name = name; // Update name in case it changed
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

                user = this.usersRepository.create({
                    clerk_user_id: clerkId,
                    email,
                    name,
                    contact_number: contactNumber,
                    role_id: defaultRole.id,
                    onboarding_completed: false,
                });
                user = await this.usersRepository.save(user);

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
                }

                // Reload with relations
                user = await this.usersRepository.findOne({
                    where: { id: user.id },
                    relations: ['role', 'subscriptions', 'subscriptions.subscription'],
                }) as User;

                console.log('New user and subscription saved successfully.');
            }
        } else {
            console.log('User already exists in database.');
            if (contactNumber && !user.contact_number) {
                // Update contact number if it was missing
                user.contact_number = contactNumber;
                await this.usersRepository.save(user);
                console.log('User contact number updated.');
            }
        }

        return { user, isNewUser };
    }

    async findByClerkId(clerkId: string) {
        return this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
            relations: ['role', 'subscriptions', 'subscriptions.subscription'],
        });
    }

    async completeOnboarding(clerkId: string): Promise<User> {
        const user = await this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
        });

        if (!user) {
            throw new Error('User not found');
        }

        user.onboarding_completed = true;
        return this.usersRepository.save(user);
    }
}
