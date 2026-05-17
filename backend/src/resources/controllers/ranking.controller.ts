import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Req,
  Res,
  HttpException,
  HttpStatus,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClerkClient } from '@clerk/clerk-sdk-node';
import type { Response } from 'express';
import { RankingService } from '../services/ranking.service';
import { PostService } from '../services/post.service';
import { PostQueryDto } from '../dto/post-query.dto';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { User } from '../../users/entities/user.entity';

@Controller('resources/rankings')
export class RankingController {
  private readonly clerkClient;

  constructor(
    private readonly rankingService: RankingService,
    private readonly postService: PostService,
    private readonly usersService: UsersService,
    configService: ConfigService,
  ) {
    this.clerkClient = createClerkClient({
      secretKey: configService.get<string>('CLERK_SECRET_KEY'),
    });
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

  @Get()
  async getRankings(@Query() query: PostQueryDto) {
    try {
      const result = await this.rankingService.getPublicRankings(query);
      return { success: true, ...result };
    } catch (e) {
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get(':slug')
  async getRankingBySlug(
    @Param('slug') slug: string,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      const viewer = await this.tryGetUser(req);
      const { post, access } = await this.postService.getPostBySlugForViewer(
        slug,
        'ranking',
        viewer,
      );
      const result = await this.rankingService.getRankingWithItems(post.id);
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
      const followersCount = await this.postService.getFollowersCount(
        post.authorId,
      );

      const items =
        access.mode === 'full' ? result.items : result.items.slice(0, 2);

      if (access.mode !== 'full') {
        res.setHeader('X-Robots-Tag', 'noindex, noarchive, nosnippet');
      }

      return {
        success: true,
        data: {
          post,
          items,
          access,
          userSubscription:
            access.viewerPlan === 'guest' ? null : access.viewerPlan,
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
      const clerkId = req.user?.sub;
      const user = await this.usersService.findByClerkId(clerkId);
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
}
