import 'dotenv/config';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { connectionSource } from './db/datasource';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ProfileModule } from './profile/profile.module';
import { JobsModule } from './schedulingjobs/jobs/jobs.module';
import { CompanyModule } from './company/company.module';
import { MyJobsModule } from './my-jobs/my-jobs.module';
import { getBullConfig } from './config/bull.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRoot(connectionSource.options),
    ...(process.env.ENABLE_SCHEDULER === 'true'
      ? [
        BullModule.forRootAsync({
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: getBullConfig,
        }),
      ]
      : []),
    UsersModule,
    AuthModule,
    ProfileModule,
    JobsModule,
    CompanyModule,
    MyJobsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
