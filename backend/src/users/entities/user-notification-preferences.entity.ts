import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity({ name: 'user_notification_preferences', schema: 'cp' })
export class UserNotificationPreferences {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @OneToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'bigint', unique: true })
  user_id: number;

  @Column({ default: true })
  email_notifications: boolean;

  @Column({ default: true })
  weekly_reports: boolean;

  @Column({ default: true })
  consultation_alerts: boolean;

  @Column({ default: true })
  marketing_emails: boolean;

  @CreateDateColumn()
  created_on: Date;

  @UpdateDateColumn()
  updated_on: Date;
}
