import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  Res,
  HttpException,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClerkClient } from '@clerk/clerk-sdk-node';
import type { Response } from 'express';
import { InterviewService } from '../services/interview.service';
import { PostService } from '../services/post.service';
import { PostQueryDto } from '../dto/post-query.dto';
import { CreateCommentDto } from '../dto/create-comment.dto';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { User } from '../../users/entities/user.entity';

@Controller('resources/interviews')
export class InterviewController {
  private readonly clerkClient;

  constructor(
    private readonly interviewService: InterviewService,
    private readonly postService: PostService,
    private readonly usersService: UsersService,
    configService: ConfigService,
  ) {
    this.clerkClient = createClerkClient({
      secretKey: configService.get<string>('CLERK_SECRET_KEY'),
    });
  }

  @Get()
  async getInterviews(@Query() query: PostQueryDto) {
    try {
      const result = await this.interviewService.getPublicInterviews(query);
      return { success: true, ...result };
    } catch (e) {
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get(':slug/pdf')
  async downloadPdf(@Param('slug') slug: string, @Res() res: Response) {
    try {
      const pdf = await this.interviewService.generateInterviewPdf(slug);
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${slug}.pdf"`,
        'Content-Length': pdf.length,
      });
      res.end(pdf);
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  private async tryGetUser(req: any): Promise<User | null> {
    try {
      const requestUserId = req?.user?.sub;
      if (requestUserId) {
        const user = await this.usersService.findByClerkId(requestUserId);
        return user ?? null;
      }

      const authHeader = req?.headers?.authorization;
      if (!authHeader) return null;

      const token = authHeader.split(' ')[1];
      if (!token) return null;

      const sessionClaims = await this.clerkClient.verifyToken(token);
      const user = await this.usersService.findByClerkId(sessionClaims.sub);
      return user ?? null;
    } catch {
      return null;
    }
  }

  @Get(':slug')
  async getInterviewBySlug(
    @Param('slug') slug: string,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      const viewer = await this.tryGetUser(req);
      const { post, access } = await this.postService.getPostBySlugForViewer(
        slug,
        'interview',
        viewer,
      );
      const ip =
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.ip ||
        'unknown';
      await this.postService.incrementViewCount(post.id, ip).catch(() => {});

      const viewerId = viewer?.id ?? null;
      const liked = viewerId
        ? await this.postService.getUserLike(viewerId, post.id)
        : false;
      const following = viewerId
        ? await this.postService.isFollowing(viewerId, post.authorId)
        : false;

      let comments: any[] = [];
      if (access.mode === 'full') {
        try {
          comments = await this.postService.getComments(post.id);
        } catch (_) {
          // comments table may be missing columns — return empty list rather than 500
        }
      }

      const followersCount = await this.postService.getFollowersCount(
        post.authorId,
      );

      if (access.mode !== 'full') {
        res.setHeader('X-Robots-Tag', 'noindex, noarchive, nosnippet');
      }

      return {
        success: true,
        data: {
          post,
          access,
          userSubscription:
            access.viewerPlan === 'guest' ? null : access.viewerPlan,
          comments,
          liked,
          following,
          followersCount,
        },
      };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post(':id/like')
  @UseGuards(ClerkAuthGuard)
  async toggleLike(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    try {
      const user = await this.usersService.findByClerkId(req.user?.sub);
      if (!user)
        throw new HttpException(
          { success: false, message: 'User not found' },
          HttpStatus.NOT_FOUND,
        );
      const result = await this.postService.toggleLike(user.id, id);
      return { success: true, data: result };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post(':id/comment')
  @UseGuards(ClerkAuthGuard)
  async addComment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateCommentDto,
    @Req() req: any,
  ) {
    try {
      const user = await this.usersService.findByClerkId(req.user?.sub);
      if (!user)
        throw new HttpException(
          { success: false, message: 'User not found' },
          HttpStatus.NOT_FOUND,
        );
      const comment = await this.postService.addComment(user.id, id, dto);
      return { success: true, data: comment };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Delete(':postId/comment/:commentId')
  @UseGuards(ClerkAuthGuard)
  async deleteComment(
    @Param('commentId', ParseIntPipe) commentId: number,
    @Req() req: any,
  ) {
    try {
      const clerkId = req.user?.sub;
      const user = await this.usersService.findByClerkId(clerkId);
      if (!user)
        throw new HttpException(
          { success: false, message: 'User not found' },
          HttpStatus.NOT_FOUND,
        );
      await this.postService.deleteComment(user.id, commentId);
      return { success: true, message: 'Comment deleted' };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Patch(':postId/comment/:commentId')
  @UseGuards(ClerkAuthGuard)
  async editComment(
    @Param('commentId', ParseIntPipe) commentId: number,
    @Body() dto: { content: string },
    @Req() req: any,
  ) {
    try {
      const clerkId = req.user?.sub;
      const user = await this.usersService.findByClerkId(clerkId);
      if (!user)
        throw new HttpException(
          { success: false, message: 'User not found' },
          HttpStatus.NOT_FOUND,
        );
      const comment = await this.postService.editComment(user.id, commentId, dto.content);
      return { success: true, data: comment };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
