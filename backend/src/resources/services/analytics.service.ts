import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Post } from '../entities/post.entity';
import { Job } from '../../my-jobs/entities/job.entity';
import { User } from '../../users/entities/user.entity';

export interface AuthorMetrics {
  totalPosts: number;
  publishedPosts: number;
  draftPosts: number;
  totalViews: number;
  totalLikes: number;
  totalComments: number;
  followersCount: number;
  postsByType: { article: number; ranking: number; interview: number };
}

export interface StudentHubMetrics {
  activeStudents: number;
  totalApplications: number;
  totalInterviews: number;
  offersReceived: number;
  activeInterviews: number;
}

export interface StudentEntry {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  avatar: string | null;
  applications: number;
  lastSeenDate: Date | null;
  toolsUsed: string[];
}

export interface ApplicationHistoryEntry {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  avatar: string | null;
  companyName: string;
  companyLogoUrl: string | null;
  jobTitle: string;
  status: 'applied' | 'interviewed' | 'offered' | 'rejected';
  appliedDate: Date | null;
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    @InjectRepository(Post) private postRepo: Repository<Post>,
    @InjectRepository(Job) private jobRepo: Repository<Job>,
    @InjectRepository(User) private userRepo: Repository<User>,
    private dataSource: DataSource,
  ) {}

  async getAuthorMetrics(authorId: number): Promise<AuthorMetrics> {
    try {
      const posts = await this.postRepo.find({ where: { authorId } });

      const totalViews = posts.reduce(
        (s, p) => s + Number(p.viewCount ?? 0),
        0,
      );
      const totalLikes = await this.dataSource
        .query(`SELECT COUNT(*) AS cnt FROM cp.likes WHERE post_id = ANY($1)`, [
          posts.map((p) => p.id),
        ])
        .then((r: any[]) => parseInt(r[0]?.cnt ?? '0', 10))
        .catch(() => 0);
      const totalComments = posts.reduce(
        (s, p) => s + Number(p.commentCount ?? 0),
        0,
      );
      const followersCount = await this.dataSource
        .query(
          `SELECT COUNT(*)::int AS cnt FROM cp.followers WHERE following_id = $1`,
          [authorId],
        )
        .then((r: any[]) => parseInt(r[0]?.cnt ?? '0', 10))
        .catch(() => 0);

      return {
        totalPosts: posts.length,
        publishedPosts: posts.filter((p) => p.status === 'published').length,
        draftPosts: posts.filter((p) => p.status === 'draft').length,
        totalViews,
        totalLikes,
        totalComments,
        followersCount,
        postsByType: {
          article: posts.filter((p) => p.postType === 'article').length,
          ranking: posts.filter((p) => p.postType === 'ranking').length,
          interview: posts.filter((p) => p.postType === 'interview').length,
        },
      };
    } catch (error) {
      this.logger.error('Error getting author metrics', error);
      return {
        totalPosts: 0,
        publishedPosts: 0,
        draftPosts: 0,
        totalViews: 0,
        totalLikes: 0,
        totalComments: 0,
        followersCount: 0,
        postsByType: { article: 0, ranking: 0, interview: 0 },
      };
    }
  }

  async getAuthorPostViewStats(
    authorId: number,
    days?: number,
  ): Promise<
    {
      id: number;
      title: string;
      postType: string;
      viewCount: number;
      slug: string;
      status: string;
      createdOn: Date;
      updatedOn: Date;
      publishedAt: Date | null;
    }[]
  > {
    try {
      const posts = await this.postRepo.find({
        where: { authorId },
        select: [
          'id',
          'title',
          'postType',
          'viewCount',
          'slug',
          'status',
          'createdOn',
          'updatedOn',
          'publishedAt',
        ],
        order: { viewCount: 'DESC' },
      });

      const normalizedDays = Number(days);
      const sinceEpoch =
        Number.isFinite(normalizedDays) && normalizedDays > 0
          ? Date.now() - normalizedDays * 24 * 60 * 60 * 1000
          : null;

      const filteredPosts =
        sinceEpoch === null
          ? posts
          : posts.filter((p) => {
              const referenceDate = p.publishedAt ?? p.updatedOn ?? p.createdOn;
              if (!referenceDate) return false;
              return new Date(referenceDate).getTime() >= sinceEpoch;
            });

      return filteredPosts.map((p) => ({
        id: p.id,
        title: p.title,
        postType: p.postType,
        viewCount: Number(p.viewCount ?? 0),
        slug: p.slug,
        status: p.status,
        createdOn: p.createdOn,
        updatedOn: p.updatedOn,
        publishedAt: p.publishedAt,
      }));
    } catch (error) {
      this.logger.error('Error getting post view stats', error);
      return [];
    }
  }

  async getStudentHubMetrics(): Promise<StudentHubMetrics> {
    try {
      const result = await this.dataSource.query(`
        SELECT
          COUNT(DISTINCT user_id)::int                                       AS "activeStudents",
          COUNT(*) FILTER (WHERE applied = true)::int                        AS "totalApplications",
          COUNT(*) FILTER (WHERE interviewed = true)::int                    AS "totalInterviews",
          COUNT(*) FILTER (WHERE offered = true)::int                        AS "offersReceived",
          COUNT(*) FILTER (WHERE interviewed = true AND rejected = false)::int AS "activeInterviews"
        FROM cp.jobs
        WHERE user_id IS NOT NULL
      `);
      const row = result[0] || {};
      return {
        activeStudents: row.activeStudents ?? 0,
        totalApplications: row.totalApplications ?? 0,
        totalInterviews: row.totalInterviews ?? 0,
        offersReceived: row.offersReceived ?? 0,
        activeInterviews: row.activeInterviews ?? 0,
      };
    } catch (error) {
      this.logger.error('Error fetching student hub metrics', error);
      return {
        activeStudents: 0,
        totalApplications: 0,
        totalInterviews: 0,
        offersReceived: 0,
        activeInterviews: 0,
      };
    }
  }

  async getStudentPages(
    page = 1,
    limit = 10,
  ): Promise<{ data: StudentEntry[]; total: number }> {
    const skip = (page - 1) * limit;
    try {
      const totalResult = await this.dataSource.query(
        `SELECT COUNT(DISTINCT user_id)::int AS total FROM cp.jobs WHERE user_id IS NOT NULL`,
      );
      const total = totalResult[0]?.total ?? 0;

      const rows = await this.dataSource.query(
        `
        SELECT
          j.user_id                                               AS "userId",
          u.first_name                                            AS "firstName",
          u.last_name                                             AS "lastName",
          u.email,
          u.avatar,
          COUNT(j.id)::int                                        AS applications,
          MAX(j.updated_on)                                       AS "lastSeenDate"
        FROM cp.jobs j
        JOIN cp.users u ON u.id = j.user_id
        GROUP BY j.user_id, u.first_name, u.last_name, u.email, u.avatar
        ORDER BY "lastSeenDate" DESC NULLS LAST
        LIMIT $1 OFFSET $2
        `,
        [limit, skip],
      );

      const data: StudentEntry[] = rows.map((r: any) => ({
        userId: r.userId,
        firstName: r.firstName || '',
        lastName: r.lastName || '',
        email: r.email || '',
        avatar: r.avatar ?? null,
        applications: r.applications ?? 0,
        lastSeenDate: r.lastSeenDate ?? null,
        toolsUsed: [],
      }));

      return { data, total };
    } catch (error) {
      this.logger.error('Error fetching student pages', error);
      return { data: [], total: 0 };
    }
  }

  async getApplicationHistory(
    page = 1,
    limit = 10,
  ): Promise<{ data: ApplicationHistoryEntry[]; total: number }> {
    const skip = (page - 1) * limit;
    try {
      const totalResult = await this.dataSource.query(
        `SELECT COUNT(*)::int AS total FROM cp.jobs WHERE applied = true`,
      );
      const total = totalResult[0]?.total ?? 0;

      const rows = await this.dataSource.query(
        `
        SELECT
          j.user_id           AS "userId",
          u.first_name        AS "firstName",
          u.last_name         AS "lastName",
          u.email,
          u.avatar,
          j.company_name      AS "companyName",
          j.company_logo_url  AS "companyLogoUrl",
          j.job_title         AS "jobTitle",
          j.applied_date      AS "appliedDate",
          j.interviewed,
          j.offered,
          j.rejected
        FROM cp.jobs j
        JOIN cp.users u ON u.id = j.user_id
        WHERE j.applied = true
        ORDER BY j.applied_date DESC NULLS LAST
        LIMIT $1 OFFSET $2
        `,
        [limit, skip],
      );

      const data: ApplicationHistoryEntry[] = rows.map((r: any) => {
        let status: 'applied' | 'interviewed' | 'offered' | 'rejected' =
          'applied';
        if (r.rejected) status = 'rejected';
        else if (r.offered) status = 'offered';
        else if (r.interviewed) status = 'interviewed';
        return {
          userId: r.userId,
          firstName: r.firstName || '',
          lastName: r.lastName || '',
          email: r.email || '',
          avatar: r.avatar ?? null,
          companyName: r.companyName || '',
          companyLogoUrl: r.companyLogoUrl ?? null,
          jobTitle: r.jobTitle || '',
          status,
          appliedDate: r.appliedDate ?? null,
        };
      });

      return { data, total };
    } catch (error) {
      this.logger.error('Error fetching application history', error);
      return { data: [], total: 0 };
    }
  }
}
