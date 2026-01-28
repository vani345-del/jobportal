import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { User } from './user.entity';

@Entity('roles')
export class Role {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ unique: true })
    name: string; // student, mentor, admin

    @Column({ nullable: true })
    description: string;

    @OneToMany(() => User, (user) => user.role)
    users: User[];
}
