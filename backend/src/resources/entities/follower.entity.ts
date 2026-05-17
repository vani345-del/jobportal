import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('followers', { schema: 'cp' })
@Unique(['followerId', 'followingId'])
export class Follower {
  @PrimaryGeneratedColumn({ name: 'id' })
  id: number;

  @Column({ name: 'follower_id', type: 'bigint' })
  followerId: number;

  @Column({ name: 'following_id', type: 'bigint' })
  followingId: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'follower_id' })
  follower: User;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'following_id' })
  following: User;

  @CreateDateColumn({ name: 'created_on', type: 'timestamp' })
  createdOn: Date;
}
