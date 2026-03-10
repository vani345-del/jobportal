import {
  Controller, Get, Post, Delete, Body, Param, Query,
  UseGuards, Req, HttpException, HttpStatus, ParseIntPipe,
  Optional,
} from '@nestjs/common';
import { PostService } from '../services/post.service';
import { PostQueryDto } from '../dto/post-query.dto';
import { CreateCommentDto } from '../dto/create-comment.dto';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';

@Controller('resources/articles')
export class ArticleController {
  constructor(
    private readonly postService: PostService,
    private readonly usersService: UsersService,
  ) {}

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

  @Get('terms')
  async getTerms(@Query('postType') postType?: string) {
    try {
      const terms = await this.postService.getPublicTerms(postType);
      return { success: true, data: terms };
    } catch (e) {
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get()
  async getArticles(@Query() query: PostQueryDto, @Req() req: any) {
    try {
      const result = await this.postService.getPublicPosts({ ...query, postType: 'article' });
      return { success: true, ...result };
    } catch (e) {
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get(':slug')
  async getArticle(@Param('slug') slug: string, @Req() req: any) {
    try {
      const post = await this.postService.getPostBySlug(slug);
      if (post.status !== 'published') {
        throw new HttpException({ success: false, message: 'Article not found' }, HttpStatus.NOT_FOUND);
      }
      const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';
      await this.postService.incrementViewCount(post.id, ip);

      const userId = await this.tryGetUser(req);
      const liked = userId ? await this.postService.getUserLike(userId, post.id) : false;
      const following = userId ? await this.postService.isFollowing(userId, post.authorId) : false;
      const [comments, followersCount] = await Promise.all([
        this.postService.getComments(post.id),
        this.postService.getFollowersCount(post.authorId),
      ]);

      return { success: true, data: { post, liked, following, comments, followersCount } };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Post(':id/like')
  @UseGuards(ClerkAuthGuard)
  async toggleLike(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    try {
      const clerkId = req.user?.sub;
      const user = await this.usersService.findByClerkId(clerkId);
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
  async addComment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateCommentDto,
    @Req() req: any,
  ) {
    try {
      const clerkId = req.user?.sub;
      const user = await this.usersService.findByClerkId(clerkId);
      if (!user) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);
      const comment = await this.postService.addComment(user.id, id, dto);
      return { success: true, data: comment };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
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
      if (!user) throw new HttpException({ success: false, message: 'User not found' }, HttpStatus.NOT_FOUND);
      await this.postService.deleteComment(user.id, commentId);
      return { success: true, message: 'Comment deleted' };
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

}
