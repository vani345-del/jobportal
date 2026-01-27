import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
    constructor(
        @InjectRepository(User)
        private usersRepository: Repository<User>,
    ) { }

    async findOrCreateByClerkId(clerkId: string, email: string, name: string, contactNumber?: string) {
        let user = await this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
        });

        if (!user) {
            // Check if a user with this email already exists
            const existingUser = await this.usersRepository.findOne({
                where: { email },
            });

            if (existingUser) {
                // Link the new Clerk ID to the existing user
                existingUser.clerk_user_id = clerkId;
                existingUser.name = name; // Update name in case it changed
                if (contactNumber) existingUser.contact_number = contactNumber;
                user = await this.usersRepository.save(existingUser);
            } else {
                user = this.usersRepository.create({
                    clerk_user_id: clerkId,
                    email,
                    name,
                    contact_number: contactNumber,
                    role: 'student', // Default role
                });
                await this.usersRepository.save(user);
            }
        } else if (contactNumber && !user.contact_number) {
            // Update contact number if it was missing
            user.contact_number = contactNumber;
            await this.usersRepository.save(user);
        }

        return user;
    }

    async findByClerkId(clerkId: string) {
        return this.usersRepository.findOne({
            where: { clerk_user_id: clerkId },
        });
    }
}
