import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'work_authorization_types', schema: 'md' })
export class WorkAuthorizationType {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column()
    code: string;

    @Column()
    name: string;

    @Column({ nullable: true })
    country: string;
}
