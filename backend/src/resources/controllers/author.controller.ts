import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpException,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import { PostService } from '../services/post.service';
import { RankingService } from '../services/ranking.service';
import { InterviewService } from '../services/interview.service';
import { AnalyticsService } from '../services/analytics.service';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { CreatePostDto } from '../dto/create-post.dto';
import { UpdatePostDto } from '../dto/update-post.dto';
import {
  CreateRankingDto,
  UpsertRankingItemsDto,
} from '../dto/create-ranking.dto';
import { PostQueryDto } from '../dto/post-query.dto';
import { CreateCommentDto } from '../dto/create-comment.dto';

@Controller('author')
@UseGuards(ClerkAuthGuard)
export class AuthorController {
  constructor(
    private readonly postService: PostService,
    private readonly rankingService: RankingService,
    private readonly interviewService: InterviewService,
    private readonly analyticsService: AnalyticsService,
    private readonly usersService: UsersService,
  ) {}

  private async resolveUser(req: any) {
    const clerkId = req.user?.sub;
    if (!clerkId)
      throw new HttpException(
        { success: false, message: 'Unauthenticated' },
        HttpStatus.UNAUTHORIZED,
      );
    const user = await this.usersService.findByClerkId(clerkId);
    if (!user)
      throw new HttpException(
        { success: false, message: 'User not found' },
        HttpStatus.NOT_FOUND,
      );
    // Role 5 = author
    if (user.role_id !== 5)
      throw new HttpException(
        { success: false, message: 'Author access required' },
        HttpStatus.FORBIDDEN,
      );
    return user;
  }

  // ── Dashboard ──────────────────────────────────────────────────────────────

  @Get('resources/dashboard/post-views')
  async getPostViews(@Req() req: any, @Query('days') days?: string) {
    try {
      const user = await this.resolveUser(req);
      const parsedDays = Number(days);
      const daysFilter =
        Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : undefined;
      const data = await this.analyticsService.getAuthorPostViewStats(
        user.id,
        daysFilter,
      );
      return { success: true, data };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('resources/dashboard')
  async getDashboard(@Req() req: any) {
    try {
      const user = await this.resolveUser(req);
      const metrics = await this.analyticsService.getAuthorMetrics(user.id);
      return { success: true, data: metrics };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // ── Posts (Content Library) ────────────────────────────────────────────────

  @Get('resources/posts')
  async getPosts(@Query() query: PostQueryDto, @Req() req: any) {
    try {
      const user = await this.resolveUser(req);
      const result = await this.postService.getAuthorPosts(user.id, query);
      return { success: true, ...result };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('resources/posts')
  async createPost(@Body() dto: CreatePostDto, @Req() req: any) {
    try {
      const user = await this.resolveUser(req);
      const post = await this.postService.createPost(user.id, dto);
      return { success: true, data: post };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('resources/posts/:id')
  async getPost(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    try {
      const user = await this.resolveUser(req);
      const post = await this.postService.getPostById(id);
      if (Number(post.authorId) !== user.id)
        throw new HttpException(
          { success: false, message: 'Not your post' },
          HttpStatus.FORBIDDEN,
        );
      return { success: true, data: post };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Put('resources/posts/:id')
  async updatePost(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePostDto,
    @Req() req: any,
  ) {
    try {
      const user = await this.resolveUser(req);
      const post = await this.postService.updatePost(user.id, id, dto);
      return { success: true, data: post };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Delete('resources/posts/:id')
  async deletePost(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    try {
      const user = await this.resolveUser(req);
      await this.postService.deletePost(user.id, id);
      return { success: true, message: 'Post deleted' };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // ── Rankings ──────────────────────────────────────────────────────────────

  @Get('resources/rankings/:postId')
  async getAuthorRanking(
    @Param('postId', ParseIntPipe) postId: number,
    @Req() req: any,
  ) {
    try {
      const user = await this.resolveUser(req);
      const result = await this.rankingService.getRankingWithItems(postId);
      if (Number(result.post.authorId) !== user.id)
        throw new HttpException(
          { success: false, message: 'Not your ranking' },
          HttpStatus.FORBIDDEN,
        );
      return { success: true, data: result };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Put('resources/rankings/:postId')
  async updateRanking(
    @Param('postId', ParseIntPipe) postId: number,
    @Body() dto: CreateRankingDto,
    @Req() req: any,
  ) {
    try {
      const user = await this.resolveUser(req);
      const post = await this.rankingService.updateRanking(
        user.id,
        postId,
        dto,
      );
      return { success: true, data: post };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('resources/rankings')
  async createRanking(@Body() dto: CreateRankingDto, @Req() req: any) {
    try {
      const user = await this.resolveUser(req);
      const post = await this.rankingService.createRanking(user.id, dto);
      return { success: true, data: post };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('resources/rankings/:postId/items')
  async upsertRankingItems(
    @Param('postId', ParseIntPipe) postId: number,
    @Body() dto: UpsertRankingItemsDto,
    @Req() req: any,
  ) {
    try {
      await this.resolveUser(req);
      const items = await this.rankingService.upsertRankingItems(postId, dto);
      return { success: true, data: items };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // ── Interviews ─────────────────────────────────────────────────────────────

  @Get('resources/interviews')
  async getAuthorInterviews(@Query() query: PostQueryDto, @Req() req: any) {
    try {
      const user = await this.resolveUser(req);
      const result = await this.interviewService.getAuthorInterviews(
        user.id,
        query,
      );
      return { success: true, ...result };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Delete('resources/interviews/:id')
  async deleteInterview(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    try {
      const user = await this.resolveUser(req);
      await this.postService.deletePost(user.id, id);
      return { success: true, message: 'Interview guide deleted' };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('resources/interviews')
  async createInterview(@Body() dto: CreatePostDto, @Req() req: any) {
    try {
      const user = await this.resolveUser(req);
      const post = await this.interviewService.createInterview(user.id, {
        ...dto,
        postType: 'interview',
      });
      return { success: true, data: post };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Put('resources/interviews/:id')
  async updateInterview(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePostDto,
    @Req() req: any,
  ) {
    try {
      const user = await this.resolveUser(req);
      const post = await this.interviewService.updateInterview(
        user.id,
        id,
        dto,
      );
      return { success: true, data: post };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // ── Student Hub ───────────────────────────────────────────────────────────

  @Get('resources/student-hub')
  async getStudentHub(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Req() req?: any,
  ) {
    try {
      await this.resolveUser(req);
      const [metrics, students] = await Promise.all([
        this.analyticsService.getStudentHubMetrics(),
        this.analyticsService.getStudentPages(page ?? 1, limit ?? 10),
      ]);
      return { success: true, data: { metrics, ...students } };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('resources/student-hub/applications')
  async getApplicationHistory(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Req() req?: any,
  ) {
    try {
      await this.resolveUser(req);
      const result = await this.analyticsService.getApplicationHistory(
        page ?? 1,
        limit ?? 10,
      );
      return { success: true, ...result };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
