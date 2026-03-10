import {
  Controller, Get, Post, Param, Query, Req, HttpException, HttpStatus, ParseIntPipe, UseGuards,
} from '@nestjs/common';
import { RankingService } from '../services/ranking.service';
import { PostService } from '../services/post.service';
import { PostQueryDto } from '../dto/post-query.dto';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';

@Controller('resources/rankings')
export class RankingController {
  constructor(
    private readonly rankingService: RankingService,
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

  @Get()
  async getRankings(@Query() query: PostQueryDto) {
    try {
      const result = await this.rankingService.getPublicRankings(query);
      return { success: true, ...result };
    } catch (e) {
      throw new HttpException({ success: false, message: e.message }, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get(':slug')
  async getRankingBySlug(@Param('slug') slug: string, @Req() req: any) {
    try {
      const result = await this.rankingService.getRankingBySlug(slug);
      const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';
      await this.postService.incrementViewCount(result.post.id, ip).catch(() => {});
      const userId = await this.tryGetUser(req);
      const liked = userId ? await this.postService.getUserLike(userId, result.post.id) : false;
      const following = userId ? await this.postService.isFollowing(userId, result.post.authorId) : false;
      const followersCount = await this.postService.getFollowersCount(result.post.authorId);
      return { success: true, data: { ...result, liked, following, followersCount } };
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
}
