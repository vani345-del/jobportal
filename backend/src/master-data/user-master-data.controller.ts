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
    userId: string;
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

      // Fetch the local user from the DB using the Clerk userId
      const localUser = await this.usersService.findByClerkId(req.user.userId);
      const submittedBy = localUser ? localUser.id : null;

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
