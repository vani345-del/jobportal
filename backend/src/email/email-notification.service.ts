import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { EmailConfigService } from './email-config.service';
import { EmailQueueService } from './email-queue.service';
import { EMAIL_CONFIG_KEYS } from './email.constants';
import { EmailTemplateRole } from './email.types';

interface UserLite {
  id: number;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
}

@Injectable()
export class EmailNotificationService {
  private readonly logger = new Logger(EmailNotificationService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly emailConfigService: EmailConfigService,
    private readonly emailQueueService: EmailQueueService,
  ) {}

  async sendToUserByTag(params: {
    userId: number;
    customTag: string;
    role: EmailTemplateRole;
    variables?: Record<string, unknown>;
    eventName?: string;
    entityId?: string;
    featureFlagKey?: string;
  }): Promise<void> {
    const enabled = await this.isEmailEnabled(params.featureFlagKey);
    if (!enabled) {
      return;
    }

    const user = await this.userRepo.findOne({
      where: { id: params.userId },
      select: ['id', 'first_name', 'last_name', 'email'],
    });

    if (!user?.email) {
      return;
    }

    await this.enqueueForUser(user, {
      customTag: params.customTag,
      role: params.role,
      variables: params.variables,
      eventName: params.eventName,
      entityId: params.entityId,
    });
  }

  async sendToAdminsByTag(params: {
    customTag: string;
    role?: EmailTemplateRole;
    variables?: Record<string, unknown>;
    eventName?: string;
    entityId?: string;
    featureFlagKey?: string;
  }): Promise<void> {
    const enabled = await this.isEmailEnabled(params.featureFlagKey);
    if (!enabled) {
      return;
    }

    const rows: Array<UserLite> = await this.userRepo.query(
      `
      SELECT DISTINCT u.id, u.first_name, u.last_name, u.email
      FROM cp.users u
      JOIN md.roles r ON r.id = u.role_id
      WHERE LOWER(COALESCE(r.name, '')) IN ('admin', 'super admin', 'super_admin')
        AND u.email IS NOT NULL
      `,
    );

    await Promise.all(
      rows.map((user) =>
        this.enqueueForUser(user, {
          customTag: params.customTag,
          role: params.role || 'ADMIN',
          variables: params.variables,
          eventName: params.eventName,
          entityId: params.entityId,
        }),
      ),
    );
  }

  async broadcastToActiveStudentsByTag(params: {
    customTag: string;
    variables?: Record<string, unknown>;
    eventName?: string;
    entityId?: string;
    featureFlagKey?: string;
  }): Promise<number> {
    const enabled = await this.isEmailEnabled(params.featureFlagKey);
    if (!enabled) {
      return 0;
    }

    const rows: Array<UserLite> = await this.userRepo.query(
      `
      SELECT DISTINCT u.id, u.first_name, u.last_name, u.email
      FROM cp.users u
      JOIN md.roles r ON r.id = u.role_id
      JOIN cp.user_subscriptions us ON us.user_id = u.id
      WHERE LOWER(COALESCE(r.name, '')) IN ('job seeker', 'student')
        AND LOWER(COALESCE(us.status::text, '')) = 'active'
        AND u.email IS NOT NULL
      `,
    );

    await Promise.all(
      rows.map((user) =>
        this.enqueueForUser(user, {
          customTag: params.customTag,
          role: 'STUDENT',
          variables: params.variables,
          eventName: params.eventName,
          entityId: params.entityId,
        }),
      ),
    );

    return rows.length;
  }

  private async enqueueForUser(
    user: UserLite,
    params: {
      customTag: string;
      role: EmailTemplateRole;
      variables?: Record<string, unknown>;
      eventName?: string;
      entityId?: string;
    },
  ): Promise<void> {
    const fullName = [user.first_name, user.last_name]
      .filter(Boolean)
      .join(' ')
      .trim();
    const mergedVariables = {
      name: fullName || user.email || 'CareerPanda User',
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      email: user.email || '',
      ...(params.variables || {}),
    };

    try {
      await this.emailQueueService.enqueueTemplatedEmail({
        customTag: params.customTag,
        templateRole: params.role,
        recipientEmail: String(user.email || ''),
        targetUserId: user.id,
        variables: mergedVariables,
        eventName: params.eventName,
        entityId: params.entityId,
      });
    } catch (error) {
      this.logger.error(
        `Failed to enqueue email ${params.customTag} for user ${user.id}: ${error?.message || error}`,
      );
    }
  }

  private async isEmailEnabled(featureFlagKey?: string): Promise<boolean> {
    const globallyEnabled = await this.emailConfigService.getBoolean(
      EMAIL_CONFIG_KEYS.globalEventsEnabled,
      true,
    );

    if (!globallyEnabled) {
      return false;
    }

    if (!featureFlagKey) {
      return true;
    }

    return this.emailConfigService.getBoolean(featureFlagKey, true);
  }
}
