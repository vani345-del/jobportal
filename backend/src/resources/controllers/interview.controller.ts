import {
  Controller, Get, Post, Delete, Body, Param, Query,
  UseGuards, Req, Res, HttpException, HttpStatus, ParseIntPipe,
} from '@nestjs/common';
import type { Response } from 'express';
import { InterviewService } from '../services/interview.service';
import { PostService } from '../services/post.service';
import { PostQueryDto } from '../dto/post-query.dto';
import { CreateCommentDto } from '../dto/create-comment.dto';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';

@Controller('resources/interviews')
export class InterviewController {
  constructor(
    private readonly interviewService: InterviewService,
    private readonly postService: PostService,
    private readonly usersService: UsersService,
  ) {}

  @Get()
  async getInterviews(@Query() query: PostQueryDto) {
    try {
      const result = await this.interviewService.getPublicInterviews(query);
      return { success: true, ...result };
    } catch (e) {
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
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
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  private async tryGetUser(req: any): Promise<number | null> {
    try {
      const clerkId = req?.user?.sub;
      if (!clerkId) return null;
      const user = await this.usersService.findByClerkId(clerkId);
      return user?.id ?? null;
    } catch {
      return null;
    }
  }

  @Get(':slug')
  async getInterviewBySlug(@Param('slug') slug: string, @Req() req: any) {
    try {
      const post = await this.interviewService.getInterviewBySlug(slug);
      const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';
      await this.postService.incrementViewCount(post.id, ip).catch(() => {});

      const userId = await this.tryGetUser(req);
      const liked = userId ? await this.postService.getUserLike(userId, post.id) : false;
      const following = userId ? await this.postService.isFollowing(userId, post.authorId) : false;

      let comments: any[] = [];
      try {
        comments = await this.postService.getComments(post.id);
      } catch (_) {
        // comments table may be missing columns — return empty list rather than 500
      }

      const followersCount = await this.postService.getFollowersCount(post.authorId);
      return { success: true, data: { post, comments, liked, following, followersCount } };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Post(':id/like')
  @UseGuards(ClerkAuthGuard)
  async toggleLike(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    try {
      const user = await this.usersService.findByClerkId(req.user?.sub);
      if (!user) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);
      const result = await this.postService.toggleLike(user.id, id);
      return { success: true, data: result };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Post(':id/comment')
  @UseGuards(ClerkAuthGuard)
  async addComment(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateCommentDto, @Req() req: any) {
    try {
      const user = await this.usersService.findByClerkId(req.user?.sub);
      if (!user) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);
      const comment = await this.postService.addComment(user.id, id, dto);
      return { success: true, data: comment };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
