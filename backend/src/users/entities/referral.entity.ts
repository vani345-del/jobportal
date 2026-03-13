import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    ManyToOne,
    JoinColumn,
    OneToOne,
} from 'typeorm';
import { User } from './user.entity';

export enum ReferralStatus {
    TRIAL = 0,
    ACTIVE = 1,
    INACTIVE = 2,
}

// String labels for display (matching Figma design)
export const ReferralStatusLabel = {
    [ReferralStatus.TRIAL]: 'Trialing',
    [ReferralStatus.ACTIVE]: 'Subscribed',
    [ReferralStatus.INACTIVE]: 'Inactive',
};

@Entity({ name: 'referrals', schema: 'cp' })
export class Referral {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => User, (user) => user.referrals)
    @JoinColumn({ name: 'referrer_id' })
    referrer: User;

    @Column()
    referrer_id: number;

    @OneToOne(() => User)
    @JoinColumn({ name: 'referred_user_id' })
    referred_user: User;

    @Column({ unique: true })
    referred_user_id: number;

    @Column({
        type: 'smallint',
        default: 0, // TRIAL
    })
    status: ReferralStatus;

    @Column({ nullable: true, type: 'int' })
    subscription_id: number | null;

    @Column('decimal', { precision: 10, scale: 2, default: 0.00 })
    commission_amount: number;

    @CreateDateColumn()
    created_on: Date;

    @UpdateDateColumn()
    updated_on: Date;
}
