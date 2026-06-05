import { Module, Global } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgentManagedGuard } from './agent-managed.guard';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { SelfMarketingRequest } from '../../self-marketing/entities/self-marketing-request.entity';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([AgentAssignment, SelfMarketingRequest]),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AgentManagedGuard,
    },
  ],
  exports: [TypeOrmModule],
})
export class AgentManagedModule {}
