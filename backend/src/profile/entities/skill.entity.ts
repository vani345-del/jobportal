import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'skills', schema: 'md' })
export class Skill {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ unique: true })
    slug: string;

    @Column()
    name: string;

    @Column({ nullable: true })
    category: string;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    created_on: Date;
}
