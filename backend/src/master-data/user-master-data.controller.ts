import {
  Controller,
  Post,
  Param,
  Body,
  Req,
  UseGuards,
  Logger,
  BadRequestException,
  Get,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { MasterDataService, TableName } from './services';
import { SubmitSuggestionDto } from './dto/suggestion.dto';
import { ResponseEnvelope, MasterDataDto } from './interfaces';
import { UsersService } from '../users/users.service';

interface AuthenticatedRequest extends Request {
  user: {
    sub?: string;  // Clerk user ID from JWT claims
    id?: string;   // Clerk user ID from full user object
    [key: string]: any;
  };
}

@Controller('user/master')
@UseGuards(ClerkAuthGuard)
export class UserMasterDataController {
  private readonly logger = new Logger(UserMasterDataController.name);

  constructor(
    private readonly masterDataService: MasterDataService,
    private readonly usersService: UsersService,
  ) {}

  @Get(':table/config')
  async getConfig(
    @Param('table') table: string,
  ): Promise<ResponseEnvelope<{ allowUserSuggestions: boolean }>> {
    try {
      const validTables: TableName[] = [
        'degrees',
        'fields-of-study',
        'industries',
        'job-roles',
        'skills',
      ];

      if (!validTables.includes(table as TableName)) {
        throw new BadRequestException(`Invalid table name: ${table}`);
      }

      const config = await this.masterDataService.getConfig(table as TableName);
      return { success: true, data: config };
    } catch (error) {
      this.logger.error(`Error fetching config: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Post(':table/suggestions')
  async submitSuggestion(
    @Param('table') table: string,
    @Body() dto: SubmitSuggestionDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ResponseEnvelope<MasterDataDto>> {
    try {
      const validTables: TableName[] = [
        'degrees',
        'fields-of-study',
        'industries',
        'job-roles',
        'skills',
      ];
      if (!validTables.includes(table as TableName)) {
        throw new BadRequestException('Invalid table name');
      }

      // Extract Clerk user ID (try both 'sub' and 'id' properties)
      const clerkUserId = req.user.sub || req.user.id;
      
      // DEBUG: Log the Clerk user ID from JWT
      this.logger.log(`[SUBMIT SUGGESTION] Clerk userId from JWT: ${clerkUserId}`);
      this.logger.log(`[SUBMIT SUGGESTION] req.user.sub: ${req.user.sub}, req.user.id: ${req.user.id}`);

      if (!clerkUserId) {
        this.logger.error('[SUBMIT SUGGESTION] No Clerk user ID found in JWT token');
        throw new BadRequestException('User identification failed');
      }

      // Fetch the local user from the DB using the Clerk userId
      const localUser = await this.usersService.findByClerkId(clerkUserId);
      
      // DEBUG: Log the local user details
      if (localUser) {
        this.logger.log(`[SUBMIT SUGGESTION] Found local user - ID: ${localUser.id}, Email: ${localUser.email}`);
      } else {
        this.logger.warn(`[SUBMIT SUGGESTION] No local user found for Clerk ID: ${req.user.userId}`);
      }
      
      const submittedBy = localUser ? localUser.id : null;
      
      // DEBUG: Log what will be stored
      this.logger.log(`[SUBMIT SUGGESTION] Storing submitted_by: ${submittedBy}, Name: ${dto.name}`);

      const result = await this.masterDataService.submitSuggestion(
        table as TableName,
        dto,
        submittedBy,
      );

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      this.logger.error(`Error submitting suggestion: ${error.message}`, error.stack);
      throw error;
    }
  }
}
