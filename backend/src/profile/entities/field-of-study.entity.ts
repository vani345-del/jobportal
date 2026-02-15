import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Degree } from './degree.entity';

@Entity({ name: 'field_of_study', schema: 'md' })
export class FieldOfStudy {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ unique: true })
    slug: string;

    @Column()
    name: string;

    @Column({ nullable: true })
    description: string;

    @Column({ type: 'bigint' })
    degree_id: number;

    @ManyToOne(() => Degree)
    @JoinColumn({ name: 'degree_id' })
    degree: Degree;

    @CreateDateColumn({ name: 'created_on', nullable: true })
    created_on: Date;
}
