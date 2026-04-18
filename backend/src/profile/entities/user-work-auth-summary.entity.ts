import {
    Entity,
    PrimaryColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'user_work_auth_summary', schema: 'cp' })
export class UserWorkAuthSummary {
    @PrimaryColumn({ name: 'user_id', type: 'bigint' })
    user_id: number;

    @Column({ name: 'location_text', type: 'text', nullable: true })
    location_text: string | null;

    @Column({ name: 'needs_sponsorship', default: false })
    needs_sponsorship: boolean;

    @Column({ name: 'sponsorship_timeline', type: 'smallint', nullable: true })
    sponsorship_timeline: number | null;

    @Column({ name: 'has_valid_work_auth', default: false })
    has_valid_work_auth: boolean;

    @Column({ name: 'earliest_expiry_date', type: 'date', nullable: true })
    earliest_expiry_date: Date | null;

    @CreateDateColumn({ name: 'created_on' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on' })
    updated_on: Date;
}
