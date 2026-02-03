import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn } from 'typeorm';
import { Role } from './role.entity';
import { UserSubscription } from './user-subscription.entity';

@Entity('users')
export class User {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ unique: true, nullable: true })
    clerk_user_id: string;

    @Column()
    name: string;

    @Column({ unique: true })
    email: string;

    @Column({ nullable: true })
    contact_number: string;

    @Column({ default: false })
    onboarding_completed: boolean;

    @CreateDateColumn()
    created_at: Date;

    @ManyToOne(() => Role, (role) => role.users)
    @JoinColumn({ name: 'role_id' })
    role: Role;

    @Column({ nullable: true })
    role_id: number;

    @OneToMany(() => UserSubscription, (userSubscription) => userSubscription.user)
    subscriptions: UserSubscription[];
}
