import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
} from 'typeorm';

@Entity({ name: 'referral_clicks', schema: 'cp' })
export class ReferralClick {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    referrer_id: number;

    @Column({ nullable: true })
    ip_address: string;

    @Column({ nullable: true })
    user_agent: string;

    @CreateDateColumn()
    clicked_at: Date;
}
