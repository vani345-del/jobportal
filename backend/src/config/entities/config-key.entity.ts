import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity({ schema: 'md', name: 'config_keys' })
export class ConfigKey {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'varchar', unique: true })
    key: string;

    @Column({ type: 'varchar', nullable: true })
    value: string;

    @Column({ type: 'text', nullable: true })
    description: string;

    @CreateDateColumn({ type: 'timestamp without time zone', name: 'created_on' })
    created_on: Date;

    @UpdateDateColumn({ type: 'timestamp without time zone', name: 'updated_on' })
    updated_on: Date;
}
