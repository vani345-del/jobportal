import {
  Injectable,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import { ConsultantProfile } from './entities/consultant-profile.entity';
import {
  ConsultantApplication,
  ConsultantApplicationStatus,
} from './entities/consultant-application.entity';
import { CreateConsultantApplicationDto } from './dto/create-consultant-application.dto';
import { UpdateConsultantApplicationStatusDto } from './dto/update-consultant-application-status.dto';

@Injectable()
export class ConsultantApplicationService {
  constructor(
    @InjectRepository(ConsultantApplication)
    private applicationRepo: Repository<ConsultantApplication>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Role)
    private roleRepo: Repository<Role>,
    @InjectRepository(ConsultantProfile)
    private consultantProfileRepo: Repository<ConsultantProfile>,
    private dataSource: DataSource,
  ) { }

  async submitApplication(userId: number, dto: CreateConsultantApplicationDto) {
    // Check if user already has a pending application
    const existing = await this.applicationRepo.findOne({
      where: { user_id: userId, status: ConsultantApplicationStatus.PENDING },
    });
    if (existing) {
      throw new BadRequestException('You already have a pending application');
    }

    const application = this.applicationRepo.create({
      user_id: userId,
      ...dto,
      status: ConsultantApplicationStatus.PENDING,
    });

    return this.applicationRepo.save(application);
  }

  async listApplicationsForAdmin() {
    return this.applicationRepo.find({
      relations: ['user'],
      order: { created_at: 'DESC' },
    });
  }

  async updateApplicationStatus(
    applicationId: number,
    dto: UpdateConsultantApplicationStatusDto,
  ) {
    const application = await this.applicationRepo.findOne({
      where: { id: applicationId },
      relations: ['user'],
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    application.status = dto.status;
    application.admin_remarks = dto.remarks ?? application.admin_remarks;

    if (dto.status === ConsultantApplicationStatus.APPROVED) {
      // Elevate user role to consultant
      const consultantRole = await this.roleRepo.findOne({
        where: { name: 'consultant' },
      });
      if (!consultantRole) {
        throw new BadRequestException('Consultant role not found in database');
      }

      const user = application.user;
      user.role_id = consultantRole.id;
      user.onboarding_completed = true;
      await this.userRepo.save(user);

      // Keep consultant flag in sync when this environment has the column.
      const consultantFlagColumnRows = await this.dataSource.query(
        `
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'cp'
          AND table_name = 'users'
          AND column_name = 'is_consultant'
        `,
      );
      const hasIsConsultantColumn = consultantFlagColumnRows.length > 0;
      if (hasIsConsultantColumn) {
        await this.dataSource.query(
          `
          UPDATE cp.users
          SET is_consultant = TRUE
          WHERE id = $1
          `,
          [user.id],
        );
      }

      // Create Consultant Profile if it doesn't exist, or reactivate if exists
      let profile = await this.consultantProfileRepo.findOne({
        where: { consultant_id: user.id },
      });

      if (!profile) {
        profile = this.consultantProfileRepo.create({
          consultant_id: user.id,
          about_me: application.experience,
          is_available: true, // Set as available when approved
        });
        await this.consultantProfileRepo.save(profile);
      } else {
        // Profile exists, reactivate it
        profile.is_available = true;
        profile.about_me = application.experience || profile.about_me;
        await this.consultantProfileRepo.save(profile);
      }
    }

    return this.applicationRepo.save(application);
  }

  async getApplicationByUserId(userId: number) {
    return this.applicationRepo.findOne({
      where: { user_id: userId },
      order: { created_at: 'DESC' },
    });
  }
}
