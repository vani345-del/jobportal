import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum TransactionType {
    CREDIT = 0,
    DEBIT = 1,
}

@Entity({ name: 'transactions', schema: 'cp' })
export class Transaction {
    @PrimaryGeneratedColumn('increment', { type: 'bigint' })
    id: number;

    @Column({ nullable: true, length: 100 })
    payment_id: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'user_id' })
    user: User;

    @Column({ type: 'bigint' })
    user_id: number;

    @Column({ type: 'smallint' })
    transaction_type: TransactionType;

    @Column({ length: 50, nullable: true })
    service_type: string;

    @Column({ length: 20, nullable: true })
    payment_mode: string;

    @Column('decimal', { precision: 10, scale: 2 })
    payment_amount: number;

    @Column({ length: 20, nullable: true })
    currency: string;

    @Column({ length: 20, nullable: true })
    time_zone: string;

    @CreateDateColumn()
    created_on: Date;

    @UpdateDateColumn()
    updated_on: Date;
}
