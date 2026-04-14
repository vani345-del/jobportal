import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

export enum ProfileRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum ProfileType {
  CONSULTANT = 1,
  AUTHOR = 2,
  RECRUITER = 3,
}

@Entity({ name: 'profile_requests', schema: 'cp' })
export class ProfileRequest {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: number;

  @Column({ type: 'bigint', name: 'user_id' })
  user_id!: number;

  // Keep status as varchar in metadata to avoid coupling to DB enum name differences.
  @Column({ type: 'varchar', default: ProfileRequestStatus.PENDING })
  status!: ProfileRequestStatus;

  @Column({ type: 'text', nullable: true })
  resume!: string | null;

  @Column({ type: 'smallint', name: 'profile_type' })
  profile_type!: ProfileType;

  @Column({ type: 'varchar', nullable: true, name: 'working_company' })
  working_company!: string | null;

  @Column({ type: 'varchar', nullable: true, name: 'current_role_name' })
  current_role_name!: string | null;

  @Column({ type: 'text', array: true, nullable: true, name: 'previous_works' })
  previous_works!: string[] | null;

  @Column({ type: 'text', nullable: true })
  experience!: string | null;

  @Column({ type: 'varchar', nullable: true, name: 'linkedin_url' })
  linkedin_url!: string | null;

  @Column({ type: 'varchar', nullable: true, name: 'portfolio_url' })
  portfolio_url!: string | null;

  @Column({ type: 'text', nullable: true, name: 'admin_remarks' })
  admin_remarks!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;
}

export const profileTypeToRoleName = (profileType: ProfileType): string => {
  if (profileType === ProfileType.CONSULTANT) return 'consultant';
  if (profileType === ProfileType.AUTHOR) return 'author';
  return 'recruiter';
};
