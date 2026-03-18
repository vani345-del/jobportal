import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'user_target_roles', schema: 'cp' })
export class UserTargetRole {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    user_id: number;

    @Column({ name: 'job_role_id', type: 'bigint', nullable: true })
    job_role_id: number | null;

    @Column({ name: 'role_text', nullable: true })
    role_text: string;

    @Column({ name: 'position', type: 'int', default: 0 })
    position: number;

    @CreateDateColumn({ name: 'created_on' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on' })
    updated_on: Date;
}
