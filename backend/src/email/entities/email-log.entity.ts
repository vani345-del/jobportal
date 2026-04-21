import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EmailDeliveryStatus } from '../email.types';

@Entity({ name: 'email_logs', schema: 'cp' })
export class EmailLog {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @Column({ type: 'varchar', length: 200, unique: true })
  idempotency_key: string;

  @Column({ type: 'bigint', nullable: true })
  template_id: number | null;

  @Column({ type: 'varchar', length: 120 })
  template_custom_tag: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  template_role: string | null;

  @Column({ type: 'bigint', nullable: true })
  target_user_id: number | null;

  @Column({ type: 'varchar', length: 255 })
  recipient_email: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  event_name: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  entity_id: string | null;

  @Column({ type: 'varchar', length: 30, default: 'pending' })
  status: EmailDeliveryStatus;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  provider_message_id: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  provider_event: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  subject: string | null;

  @Column({ type: 'text', nullable: true })
  rendered_html: string | null;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  variables_json: Record<string, unknown>;

  @Column({ type: 'text', nullable: true })
  error_message: string | null;

  @Column({ type: 'jsonb', nullable: true })
  error_payload: Record<string, unknown> | null;

  @Column({ type: 'timestamptz', nullable: true })
  sent_on: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_on: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_on: Date;
}
