import {
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
  Req,
  HttpException,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { PostService } from '../services/post.service';
import { UsersService } from '../../users/users.service';

@Controller('resources/authors')
export class ResourcesAuthorController {
  constructor(
    private readonly postService: PostService,
    private readonly usersService: UsersService,
  ) {}

  @Get(':authorId')
  async getPublicAuthorProfile(
    @Param('authorId', ParseIntPipe) authorId: number,
    @Req() req: any,
  ) {
    try {
      const user = await this.usersService.findById(authorId);
      if (!user)
        throw new HttpException(
          { success: false, message: 'Author not found' },
          HttpStatus.NOT_FOUND,
        );

      const [postsResult, followersCount, followingCount] = await Promise.all([
        this.postService.getPublicPosts({ authorId, limit: 50 }),
        this.postService.getFollowersCount(authorId),
        this.postService.getFollowingCount(authorId),
      ]);

      let following = false;
      try {
        const clerkId = req?.user?.sub;
        if (clerkId) {
          const viewer = await this.usersService.findByClerkId(clerkId);
          if (viewer)
            following = await this.postService.isFollowing(viewer.id, authorId);
        }
      } catch {
        /* optional auth */
      }

      return {
        success: true,
        data: {
          id: user.id,
          firstName: user.first_name,
          lastName: user.last_name,
          avatar: user.avatar,
          title: user.current_position,
          websiteUrl: user.website_url,
          githubUrl: user.github_url,
          linkedinUrl: user.linkedin_url,
          followersCount,
          followingCount,
          articlesCount: postsResult.total,
          posts: postsResult.data,
          following,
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

  @Post(':authorId/follow')
  @UseGuards(ClerkAuthGuard)
  async followAuthor(
    @Param('authorId', ParseIntPipe) authorId: number,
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
      const result = await this.postService.toggleFollow(user.id, authorId);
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
