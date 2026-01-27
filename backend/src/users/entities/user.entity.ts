import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('users')
export class User {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ unique: true, nullable: true })
    clerk_user_id: string;

    @Column()
    name: string;

    @Column({ unique: true })
    email: string;

    @Column({ nullable: true })
    contact_number: string;

    @Column({
        type: 'enum',
        enum: ['student', 'admin', 'recruiter', 'author', 'consultant', 'super admin'],
        default: 'student',
    })
    role: string;
}
