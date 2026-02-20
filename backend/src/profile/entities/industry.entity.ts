import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
} from 'typeorm';

@Entity({ name: 'industries', schema: 'md' })
export class Industry {
    @PrimaryGeneratedColumn({ type: 'bigint' })
    id: number;

    @Column({ unique: true })
    slug: string;

    @Column()
    name: string;

    @CreateDateColumn({ name: 'created_on', nullable: true })
    created_on: Date;
}
