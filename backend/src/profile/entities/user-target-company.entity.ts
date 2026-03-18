import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'user_target_companies', schema: 'cp' })
export class UserTargetCompany {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ name: 'user_id', type: 'bigint' })
    user_id: number;

    @Column({ name: 'company_id', type: 'bigint', nullable: true })
    company_id: number | null;

    @Column({ name: 'company_name' })
    company_name: string;

    @Column({ name: 'position', type: 'int', default: 0 })
    position: number;

    @CreateDateColumn({ name: 'created_on' })
    created_on: Date;

    @UpdateDateColumn({ name: 'updated_on' })
    updated_on: Date;
}
