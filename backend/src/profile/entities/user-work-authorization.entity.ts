import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'user_work_authorizations', schema: 'cp' })
export class UserWorkAuthorization {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    user_id: number;

    @Column({ name: 'wa_type_id', type: 'bigint' })
    wa_type_id: number;

    @Column({ name: 'start_date', type: 'date', nullable: true })
    start_date: Date | null;

    @Column({ name: 'end_date', type: 'date', nullable: true })
    end_date: Date | null;

    @Column({ name: 'is_active', default: true })
    is_active: boolean;

    @Column({ name: 'source', type: 'text', nullable: true })
    source: string | null;

    @Column({ name: 'custom_type_name', type: 'varchar', length: 255, nullable: true })
    custom_type_name: string | null;

    @CreateDateColumn({ name: 'created_on' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on' })
    updated_on: Date;
}
