import {
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { UsersService } from '../../users/users.service';
import { PostService } from '../services/post.service';

@Controller('admin/articles')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('admin', 'super admin')
export class AdminArticlesController {
  constructor(
    private readonly postService: PostService,
    private readonly usersService: UsersService,
  ) {}

  private resolveStatusFilter(
    status?: string,
    reviewStatus?: string,
  ): string | undefined {
    const raw = String(status || reviewStatus || '')
      .trim()
      .toLowerCase();
    if (!raw || raw === 'all') return undefined;
    if (raw === 'in_review') return 'pending';
    if (raw === 'approved') return 'published';
    if (raw === 'rejected') return 'draft';
    return raw;
  }

  private async resolveAdminUser(req: any) {
    const clerkId = req.user?.sub;
    if (!clerkId) {
      throw new HttpException(
        { success: false, message: 'Unauthenticated' },
        HttpStatus.UNAUTHORIZED,
      );
    }

    const user = await this.usersService.findByClerkId(clerkId);
    if (!user) {
      throw new HttpException(
        { success: false, message: 'User not found' },
        HttpStatus.NOT_FOUND,
      );
    }

    return user;
  }

  @Get()
  async getReviewQueue(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('reviewStatus') reviewStatus?: string,
    @Query('search') search?: string,
  ) {
    try {
      const resolvedStatus = this.resolveStatusFilter(status, reviewStatus);
      const result = await this.postService.getAdminArticleReviewQueue({
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        status: resolvedStatus,
        search,
      });

      return { success: true, ...result };
    } catch (error) {
      console.error(
        '[AdminArticlesController] Failed to load article review queue:',
        error,
      );
      if (error instanceof HttpException) throw error;
      const anyError = error;
      throw new HttpException(
        {
          success: false,
          message: anyError?.message || 'Failed to load article review queue',
          detail: anyError?.detail,
          code: anyError?.code,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get(':id')
  async getArticleForReview(@Param('id', ParseIntPipe) id: number) {
    try {
      const article = await this.postService.getPostById(id);
      return { success: true, data: article };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        { success: false, message: error.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Patch(':id/approve')
  async approveArticle(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    try {
      const adminUser = await this.resolveAdminUser(req);
      const article = await this.postService.approveArticleByAdmin(
        adminUser.id,
        id,
      );
      return { success: true, data: article };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        { success: false, message: error.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Patch(':id/reject')
  async rejectArticle(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { notes?: string },
  ) {
    try {
      const adminUser = await this.resolveAdminUser(req);
      const article = await this.postService.rejectArticleByAdmin(
        adminUser.id,
        id,
        body?.notes,
      );
      return { success: true, data: article };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        { success: false, message: error.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
