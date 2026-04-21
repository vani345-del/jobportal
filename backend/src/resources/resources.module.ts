import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Post } from './entities/post.entity';
import { PostTerm } from './entities/post-term.entity';
import { Term } from './entities/term.entity';
import { Taxonomy } from './entities/taxonomy.entity';
import { Like } from './entities/like.entity';
import { Comment } from './entities/comment.entity';
import { Follower } from './entities/follower.entity';
import { ListPost } from './entities/list-post.entity';
import { ListItem } from './entities/list-item.entity';

import { PostService } from './services/post.service';
import { RankingService } from './services/ranking.service';
import { InterviewService } from './services/interview.service';
import { AnalyticsService } from './services/analytics.service';

import { AuthorController } from './controllers/author.controller';
import { ArticleController } from './controllers/article.controller';
import { RankingController } from './controllers/ranking.controller';
import { InterviewController } from './controllers/interview.controller';
import { AnalyticsController } from './controllers/analytics.controller';
import { ResourcesAuthorController } from './controllers/resources-author.controller';
import { AdminArticlesController } from './controllers/admin-articles.controller';

import { UsersModule } from '../users/users.module';
import { NotificationModule } from '../notifications/notification.module';
import { Job } from '../my-jobs/entities/job.entity';
import { User } from '../users/entities/user.entity';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Post,
      PostTerm,
      Term,
      Taxonomy,
      Like,
      Comment,
      Follower,
      ListPost,
      ListItem,
      Job,
      User,
    ]),
    UsersModule,
    NotificationModule,
    EmailModule,
  ],
  controllers: [
    AuthorController,
    ArticleController,
    AdminArticlesController,
    RankingController,
    InterviewController,
    AnalyticsController,
    ResourcesAuthorController,
  ],
  providers: [
    PostService,
    RankingService,
    InterviewService,
    AnalyticsService,
  ],
  exports: [PostService, RankingService, InterviewService, AnalyticsService],
})
export class ResourcesModule {}
