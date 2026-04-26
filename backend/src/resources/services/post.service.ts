import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike, DataSource } from 'typeorm';
import { JSDOM } from 'jsdom';
import { User } from '../../users/entities/user.entity';
import { Post, PostSubscriptionPlan } from '../entities/post.entity';
import { PostTerm } from '../entities/post-term.entity';
import { Term } from '../entities/term.entity';
import { Taxonomy } from '../entities/taxonomy.entity';
import { Like as LikeEntity } from '../entities/like.entity';
import { Comment } from '../entities/comment.entity';
import { Follower } from '../entities/follower.entity';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTypeId } from '../../notifications/entities/notification.entity';
import { EmailNotificationService } from '../../email/email-notification.service';
import { EmailCustomTags } from '../../email/email-custom-tags';
import { CreatePostDto } from '../dto/create-post.dto';
import { UpdatePostDto } from '../dto/update-post.dto';
import { PostQueryDto } from '../dto/post-query.dto';
import { CreateCommentDto } from '../dto/create-comment.dto';

export type ViewerSubscriptionPlan = 'guest' | PostSubscriptionPlan;
export type ArticleAccessMode = 'full' | 'preview' | 'locked';

export interface ArticleAccessState {
  articlePlan: PostSubscriptionPlan;
  viewerPlan: ViewerSubscriptionPlan;
  granted: boolean;
  mode: ArticleAccessMode;
  upgradeTarget: PostSubscriptionPlan | null;
  isAuthor: boolean;
  isAdmin: boolean;
  isLoggedIn: boolean;
}

export interface ArticleReadResult {
  post: Post;
  access: ArticleAccessState;
}

export interface AdminArticleReviewQuery {
  page?: number;
  limit?: number;
  reviewStatus?: string;
  search?: string;
}

@Injectable()
export class PostService {
  private readonly logger = new Logger(PostService.name);
  private readonly articlePreviewTextLimit = 220;
  private postColumnsCache: Set<string> | null = null;

  constructor(
    @InjectRepository(Post) private postRepo: Repository<Post>,
    @InjectRepository(PostTerm) private postTermRepo: Repository<PostTerm>,
    @InjectRepository(Term) private termRepo: Repository<Term>,
    @InjectRepository(Taxonomy) private taxonomyRepo: Repository<Taxonomy>,
    @InjectRepository(LikeEntity) private likeRepo: Repository<LikeEntity>,
    @InjectRepository(Comment) private commentRepo: Repository<Comment>,
    @InjectRepository(Follower) private followerRepo: Repository<Follower>,
    private dataSource: DataSource,
    private notificationService: NotificationService,
    private readonly emailNotificationService: EmailNotificationService,
  ) { }

  // ── Utility ──────────────────────────────────────────────────────────────

  private generateSlug(title: string): string {
    if (!title) return `post-${Date.now()}`;
    return title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 200);
  }

  private calcReadTime(html: string): number {
    const wordsPerMinute = 238;
    // Strip code blocks first (they inflate word count unfairly)
    const noCode = html.replace(/<pre[^>]*>.*?<\/pre>/gis, '')
      .replace(/<code[^>]*>.*?<\/code>/gis, '');
    const text = noCode.replace(/<[^>]+>/g, ' ');
    const words = text.split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / wordsPerMinute));
  }

  private normalizeSubscriptionPlan(plan?: string | null): PostSubscriptionPlan {
    const normalized = String(plan ?? '').trim().toLowerCase();
    if (normalized === 'basic') return 'basic';
    if (normalized === 'pro' || normalized === 'premium') return 'pro';
    return 'free';
  }

  private isArticlePostType(postType?: string | null): boolean {
    return String(postType ?? '').trim().toLowerCase() === 'article';
  }

  private clonePost(post: Post): Post {
    return Object.assign(new Post(), post);
  }

  private normalizePostRecord(post: Post): Post {
    const normalized = this.clonePost(post);
    normalized.subscriptionPlan = this.normalizeSubscriptionPlan(post.subscriptionPlan);
    return normalized;
  }

  private stripPostBodyForListing(post: Post): Post {
    const stripped = this.normalizePostRecord(post);
    stripped.contentHtml = null;
    stripped.contentJson = null;
    return stripped;
  }

  private getNodeTextLength(node: Node): number {
    if (node.nodeType === node.TEXT_NODE) {
      return node.textContent?.length ?? 0;
    }

    if (node.nodeType !== node.ELEMENT_NODE) {
      return 0;
    }

    let totalLength = 0;
    for (const child of Array.from(node.childNodes)) {
      totalLength += this.getNodeTextLength(child);
    }
    return totalLength;
  }

  private cloneUntilTextLimit(sourceParent: Node, targetParent: Node, remaining: { value: number }): void {
    for (const child of Array.from(sourceParent.childNodes)) {
      if (remaining.value <= 0) break;

      if (child.nodeType === child.TEXT_NODE) {
        const text = child.textContent ?? '';
        if (!text) continue;

        const slice = text.slice(0, remaining.value);
        if (!slice) continue;

        const ownerDocument = targetParent.ownerDocument ?? sourceParent.ownerDocument;
        if (!ownerDocument) continue;

        targetParent.appendChild(ownerDocument.createTextNode(slice));
        remaining.value -= slice.length;
        continue;
      }

      if (child.nodeType !== child.ELEMENT_NODE) {
        continue;
      }

      const element = child as Element;
      const tagName = element.tagName.toLowerCase();
      if (tagName === 'script' || tagName === 'style' || tagName === 'iframe') {
        continue;
      }

      const childTextLength = this.getNodeTextLength(element);
      if (childTextLength === 0) {
        targetParent.appendChild(element.cloneNode(true));
        continue;
      }

      if (childTextLength <= remaining.value) {
        targetParent.appendChild(element.cloneNode(true));
        remaining.value -= childTextLength;
        continue;
      }

      const shallowClone = element.cloneNode(false);
      targetParent.appendChild(shallowClone);
      this.cloneUntilTextLimit(element, shallowClone, remaining);
      break;
    }
  }

  private buildPreviewHtml(html?: string | null): string | null {
    if (!html) return null;

    const sourceDom = new JSDOM(`<body>${html}</body>`);
    const sourceBody = sourceDom.window.document.body;
    const totalTextLength = this.getNodeTextLength(sourceBody);

    if (totalTextLength <= 0) {
      return html;
    }

    const previewDom = new JSDOM('<body></body>');
    const remaining = {
      value: Math.max(1, Math.min(this.articlePreviewTextLimit, Math.ceil(totalTextLength / 2))),
    };
    this.cloneUntilTextLimit(sourceBody, previewDom.window.document.body, remaining);

    return previewDom.window.document.body.innerHTML.trim();
  }

  private getActiveViewerPlan(user?: User | null): ViewerSubscriptionPlan {
    if (!user) return 'guest';

    const now = Date.now();
    const activeSubscription = (user.subscriptions ?? [])
      .filter((subscription) => {
        if (!subscription || subscription.status !== 'active') return false;
        if (!subscription.end_date) return true;
        return new Date(subscription.end_date).getTime() >= now;
      })
      .sort((left, right) => new Date(right.start_date).getTime() - new Date(left.start_date).getTime())[0];

    return this.normalizeSubscriptionPlan(activeSubscription?.subscription?.name);
  }

  private getPrivilegeFlags(post: Post, user?: User | null): { isAuthor: boolean; isAdmin: boolean } {
    const roleName = user?.role?.name?.trim().toLowerCase();

    return {
      isAuthor: !!user && Number(post.authorId) === Number(user.id),
      isAdmin: roleName === 'admin' || roleName === 'super admin',
    };
  }

  private buildArticleAccess(post: Post, user?: User | null): ArticleAccessState {
    const articlePlan = this.normalizeSubscriptionPlan(post.subscriptionPlan);
    const viewerPlan = this.getActiveViewerPlan(user);
    const { isAuthor, isAdmin } = this.getPrivilegeFlags(post, user);

    if (articlePlan === 'free' || isAuthor || isAdmin) {
      return {
        articlePlan,
        viewerPlan,
        granted: true,
        mode: 'full',
        upgradeTarget: null,
        isAuthor,
        isAdmin,
        isLoggedIn: viewerPlan !== 'guest',
      };
    }

    if (articlePlan === 'basic') {
      const granted = viewerPlan === 'basic' || viewerPlan === 'pro';
      return {
        articlePlan,
        viewerPlan,
        granted,
        mode: granted ? 'full' : 'preview',
        upgradeTarget: 'basic',
        isAuthor,
        isAdmin,
        isLoggedIn: viewerPlan !== 'guest',
      };
    }

    const granted = viewerPlan === 'pro';
    return {
      articlePlan,
      viewerPlan,
      granted,
      mode: granted ? 'full' : 'locked',
      upgradeTarget: 'pro',
      isAuthor,
      isAdmin,
      isLoggedIn: viewerPlan !== 'guest',
    };
  }

  private redactArticleForViewer(post: Post, access: ArticleAccessState): Post {
    const redacted = this.normalizePostRecord(post);

    if (access.mode === 'full') {
      return redacted;
    }

    redacted.contentJson = null;
    // Keep all non-full access responses to a short snippet so UI can show
    // a real-content preview before the upgrade wall (basic/pro).
    redacted.contentHtml = this.buildPreviewHtml(post.contentHtml);

    return redacted;
  }

  private async ensureUniqueSlug(base: string, excludeId?: number): Promise<string> {
    let slug = base;
    let counter = 1;
    while (true) {
      const existing = await this.postRepo.findOne({ where: { slug } });
      if (!existing || existing.id === excludeId) break;
      slug = `${base}-${counter++}`;
    }
    return slug;
  }

  private async getOrCreateTerm(slug: string, taxonomyCode: string): Promise<Term> {
    const existing = await this.termRepo.findOne({ where: { slug } });
    if (existing) return existing;
    let taxonomy = await this.taxonomyRepo.findOne({ where: { code: taxonomyCode } });
    if (!taxonomy) {
      taxonomy = await this.taxonomyRepo.save(this.taxonomyRepo.create({ code: taxonomyCode }));
    }
    const name = slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    return this.termRepo.save(this.termRepo.create({ slug, name, taxonomyId: taxonomy.id }));
  }

  private async syncPostTerms(
    postId: number,
    categorySlugs: string[],
    tagSlugs: string[],
  ): Promise<void> {
    await this.postTermRepo.delete({ postId });
    const rows: { postId: number; termId: number }[] = [];
    const seen = new Set<number>();
    for (const slug of categorySlugs) {
      const term = await this.getOrCreateTerm(slug, 'category');
      if (!seen.has(term.id)) { seen.add(term.id); rows.push({ postId, termId: term.id }); }
    }
    for (const slug of tagSlugs) {
      const term = await this.getOrCreateTerm(slug, 'tag');
      if (!seen.has(term.id)) { seen.add(term.id); rows.push({ postId, termId: term.id }); }
    }
    if (rows.length > 0) {
      await this.postTermRepo.insert(rows);
    }
  }

  private async getAdminReviewerIds(): Promise<number[]> {
    const rows: Array<{ id: number | string }> = await this.dataSource.query(
      `
      SELECT DISTINCT u.id
      FROM cp.users u
      JOIN md.roles r ON r.id = u.role_id
      WHERE LOWER(r.name) IN ('admin', 'super admin')
      `,
    );

    return rows
      .map((row) => Number(row.id))
      .filter((id) => Number.isFinite(id) && id > 0);
  }

  private async notifyAdminsArticleSubmitted(post: Pick<Post, 'id' | 'title' | 'authorId'>): Promise<void> {
    try {
      const reviewerIds = await this.getAdminReviewerIds();
      if (reviewerIds.length === 0) return;

      await Promise.all(
        reviewerIds.map((reviewerId) =>
          this.notificationService.createForUser({
            userId: reviewerId,
            senderId: Number(post.authorId),
            type: NotificationTypeId.ARTICLE_SUBMITTED_FOR_REVIEW,
            subject: 'Article pending review',
            message: `"${post.title}" was submitted for approval.`,
          }),
        ),
      );

      await this.emailNotificationService.sendToAdminsByTag({
        customTag: EmailCustomTags.ADMIN_ARTICLE_SUBMITTED,
        role: 'ADMIN',
        variables: {
          article_title: post.title,
        },
        eventName: 'article_submitted',
        entityId: `${post.id}`,
        featureFlagKey: 'EMAIL_FEATURE_RESOURCES_ENABLED',
      });
    } catch (error) {
      this.logger.error('Failed to notify admins about article submission', error?.stack ?? error);
    }
  }

  private async notifyAuthorOnModerationDecision(params: {
    post: Pick<Post, 'id' | 'title' | 'authorId'>;
    adminUserId: number;
    approved: boolean;
    reviewNotes?: string | null;
  }): Promise<void> {
    const { post, adminUserId, approved, reviewNotes } = params;

    try {
      const type = approved
        ? NotificationTypeId.ARTICLE_APPROVED
        : NotificationTypeId.ARTICLE_REJECTED;

      const subject = approved
        ? 'Article approved and published'
        : 'Article review completed';

      const message = approved
        ? `Your article "${post.title}" is now live.`
        : reviewNotes
          ? `Your article "${post.title}" was rejected. Notes: ${reviewNotes}`
          : `Your article "${post.title}" was rejected. Please update and resubmit.`;

      await this.notificationService.createForUser({
        userId: Number(post.authorId),
        senderId: adminUserId,
        type,
        subject,
        message,
      });

      await this.emailNotificationService.sendToUserByTag({
        userId: Number(post.authorId),
        customTag: approved
          ? EmailCustomTags.AUTHOR_ARTICLE_APPROVED
          : EmailCustomTags.AUTHOR_ARTICLE_REJECTED,
        role: 'AUTHOR',
        variables: {
          article_title: post.title,
          review_notes: reviewNotes || '',
        },
        eventName: approved ? 'article_approved' : 'article_rejected',
        entityId: `${post.id}`,
        featureFlagKey: 'EMAIL_FEATURE_RESOURCES_ENABLED',
      });
    } catch (error) {
      this.logger.error('Failed to notify article author about moderation decision', error?.stack ?? error);
    }
  }

  private async getPostColumns(): Promise<Set<string>> {
    if (this.postColumnsCache) {
      return this.postColumnsCache;
    }

    try {
      const rows: Array<{ column_name: string }> = await this.dataSource.query(
        `
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'cp' AND table_name = 'posts'
        `,
      );

      this.postColumnsCache = new Set(
        rows
          .map((row) => String(row.column_name || '').trim().toLowerCase())
          .filter((name) => !!name),
      );
      return this.postColumnsCache;
    } catch (error) {
      this.logger.warn(
        `Failed to inspect cp.posts columns, falling back to entity metadata: ${error?.message ?? error}`,
      );
      this.postColumnsCache = new Set(
        this.postRepo.metadata.columns
          .map((column) => String(column.databaseName || '').trim().toLowerCase())
          .filter((name) => !!name),
      );
      return this.postColumnsCache;
    }
  }

  private buildPublicPostSelectColumns(existingColumns: Set<string>): string[] {
    const columns: Array<[property: string, columnName: string]> = [
      ['id', 'id'],
      ['authorId', 'author_id'],
      ['title', 'title'],
      ['slug', 'slug'],
      ['excerpt', 'excerpt'],
      ['thumbnailUrl', 'hero_image_url'],
      ['contentHtml', 'content_html'],
      ['contentJson', 'content_json'],
      ['postType', 'post_type'],
      ['status', 'status'],
      ['enableComments', 'allow_comments'],
      ['isFeatured', 'is_featured'],
      ['pinWeight', 'pin_weight'],
      ['shareCount', 'share_count'],
      ['subscriptionPlan', 'subscription_plan'],
      ['accessLevelId', 'access_level_id'],
      ['accessRoleId', 'access_role_id'],
      ['viewCount', 'view_count'],
      ['likeCount', 'like_count'],
      ['commentCount', 'comment_count'],
      ['readTimeMinutes', 'read_time_minutes'],
      ['publishedAt', 'published_at'],
      ['pdfUrl', 'pdf_url'],
      ['pdfLabel', 'pdf_label'],
      ['createdOn', 'created_on'],
      ['updatedOn', 'updated_on'],
    ];

    return columns
      .filter(([, columnName]) => existingColumns.has(columnName))
      .map(([property]) => `p.${property}`);
  }

  // ── Author CRUD ───────────────────────────────────────────────────────────

  async createPost(authorId: number, dto: CreatePostDto): Promise<Post> {
    const baseSlug = dto.slug ? dto.slug : this.generateSlug(dto.title);
    const slug = await this.ensureUniqueSlug(baseSlug);

    const postType = dto.postType ?? 'article';
    const isArticle = this.isArticlePostType(postType);
    const requestedStatus = (dto.status ?? 'draft').toLowerCase();
    const now = new Date();

    // For articles: if author tries to publish, set to 'pending' for admin review
    // For non-articles (rankings, interviews): allow direct publish
    let finalStatus = requestedStatus;
    if (isArticle && requestedStatus === 'published') {
      finalStatus = 'pending'; // Needs admin approval
    }

    const post = this.postRepo.create({
      authorId,
      title: dto.title,
      slug,
      excerpt: dto.excerpt ?? null,
      contentHtml: dto.contentHtml ?? null,
      contentJson: dto.contentJson ?? null,
      thumbnailUrl: dto.thumbnailUrl ?? null,
      postType,
      status: finalStatus,
      enableComments: dto.enableComments ?? true,
      subscriptionPlan: this.normalizeSubscriptionPlan(dto.subscriptionPlan),
      readTimeMinutes: dto.contentHtml ? this.calcReadTime(dto.contentHtml) : (dto.readTimeMinutes ?? null),
      publishedAt: finalStatus === 'published' ? now : null,
      pdfUrl: dto.pdfUrl ?? null,
      pdfLabel: dto.pdfLabel ?? null,
    });
    const saved = await this.postRepo.save(post);

    if ((dto.categorySlugs?.length ?? 0) > 0 || (dto.tagSlugs?.length ?? 0) > 0) {
      await this.syncPostTerms(saved.id, dto.categorySlugs ?? [], dto.tagSlugs ?? []);
    }

    // Notify admins if article submitted for review
    if (isArticle && finalStatus === 'pending') {
      await this.notifyAdminsArticleSubmitted(saved);
    }

    return this.getPostById(saved.id);
  }

  async getAuthorPosts(authorId: number, query: PostQueryDto): Promise<{ data: Post[]; total: number }> {
    const { page = 1, limit = 20, postType, status, search } = query;
    const skip = (page - 1) * limit;

    const qb = this.postRepo.createQueryBuilder('p')
      .leftJoinAndSelect('p.postTerms', 'pt')
      .leftJoinAndSelect('pt.term', 't')
      .leftJoinAndSelect('t.taxonomy', 'tx')
      .where('p.authorId = :authorId', { authorId });

    if (postType) {
      qb.andWhere('p.postType ILIKE :postType', { postType });
    }
    if (status) {
      qb.andWhere('p.status ILIKE :status', { status });
    }
    if (search) {
      qb.andWhere('p.title ILIKE :search', { search: `%${search}%` });
    }

    qb.orderBy('p.createdOn', 'DESC')
      .skip(skip)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data: data.map((post) => this.normalizePostRecord(post)), total };
  }

  async getPostById(id: number): Promise<Post> {
    const post = await this.postRepo.findOne({
      where: { id },
      relations: ['postTerms', 'postTerms.term', 'postTerms.term.taxonomy', 'author'],
    });
    if (!post) throw new NotFoundException(`Post #${id} not found`);
    return this.normalizePostRecord(post);
  }

  async getPostBySlug(slug: string): Promise<Post> {
    const post = await this.postRepo.findOne({
      where: { slug },
      relations: ['postTerms', 'postTerms.term', 'postTerms.term.taxonomy', 'author'],
    });
    if (!post) throw new NotFoundException(`Post with slug "${slug}" not found`);
    return this.normalizePostRecord(post);
  }

  async getPostBySlugForViewer(
    slug: string,
    postType: 'article' | 'ranking' | 'interview',
    viewer?: User | null,
  ): Promise<ArticleReadResult> {
    const postColumns = await this.getPostColumns();
    const selectColumns = this.buildPublicPostSelectColumns(postColumns);

    const post = await this.postRepo
      .createQueryBuilder('p')
      .select(selectColumns.length > 0 ? selectColumns : ['p.id'])
      .leftJoinAndSelect('p.postTerms', 'pt')
      .leftJoinAndSelect('pt.term', 't')
      .leftJoinAndSelect('t.taxonomy', 'tx')
      .leftJoinAndSelect('p.author', 'a')
      .where('p.slug = :slug', { slug })
      .andWhere('LOWER(COALESCE(p.postType, :defaultType)) = :postType', {
        defaultType: 'article',
        postType: postType.toLowerCase(),
      })
      .getOne();

    if (!post || post.status !== 'published') {
      throw new NotFoundException(`${postType} with slug "${slug}" not found`);
    }

    const normalizedPost = this.normalizePostRecord(post);
    const access = this.buildArticleAccess(normalizedPost, viewer);
    return {
      post: this.redactArticleForViewer(normalizedPost, access),
      access,
    };
  }

  async getArticleBySlugForViewer(slug: string, viewer?: User | null): Promise<ArticleReadResult> {
    return this.getPostBySlugForViewer(slug, 'article', viewer);
  }

  async updatePost(authorId: number, id: number, dto: UpdatePostDto): Promise<Post> {
    const post = await this.getPostById(id);
    if (Number(post.authorId) !== authorId) throw new ForbiddenException('Not your post');

    const isArticle = this.isArticlePostType(post.postType);
    const currentStatus = post.status?.toLowerCase();

    // Don't allow editing if article is pending admin review
    if (isArticle && currentStatus === 'pending') {
      throw new ForbiddenException('Cannot edit article while it is pending admin review');
    }

    if (dto.slug && dto.slug !== post.slug) {
      dto.slug = await this.ensureUniqueSlug(dto.slug, id);
    }

    if (dto.categorySlugs !== undefined || dto.tagSlugs !== undefined) {
      await this.syncPostTerms(id, dto.categorySlugs ?? [], dto.tagSlugs ?? []);
    }

    const readTimeMinutes = dto.contentHtml ? this.calcReadTime(dto.contentHtml) : post.readTimeMinutes;
    const now = new Date();

    const incomingStatus = dto.status?.toLowerCase();
    let finalStatus = incomingStatus ?? currentStatus;
    let publishedAtToPersist = post.publishedAt;

    // For articles: if author tries to publish, set to 'pending' for admin review
    if (isArticle && incomingStatus === 'published') {
      finalStatus = 'pending';
      publishedAtToPersist = null; // Clear published date until admin approves
    } else if (!isArticle && incomingStatus === 'published' && currentStatus !== 'published') {
      // For non-articles, allow direct publish
      publishedAtToPersist = now;
    }

    await this.postRepo.update(id, {
      title: dto.title ?? post.title,
      slug: dto.slug ?? post.slug,
      excerpt: dto.excerpt ?? post.excerpt,
      contentHtml: dto.contentHtml ?? post.contentHtml,
      contentJson: dto.contentJson ?? post.contentJson,
      thumbnailUrl: dto.thumbnailUrl ?? post.thumbnailUrl,
      status: finalStatus,
      enableComments: dto.enableComments ?? post.enableComments,
      subscriptionPlan: dto.subscriptionPlan !== undefined
        ? this.normalizeSubscriptionPlan(dto.subscriptionPlan)
        : this.normalizeSubscriptionPlan(post.subscriptionPlan),
      readTimeMinutes,
      publishedAt: publishedAtToPersist,
      pdfUrl: dto.pdfUrl !== undefined ? (dto.pdfUrl ?? null) : post.pdfUrl,
      pdfLabel: dto.pdfLabel !== undefined ? (dto.pdfLabel ?? null) : post.pdfLabel,
    } as any);

    // Notify admins if article submitted for review
    if (isArticle && finalStatus === 'pending' && currentStatus !== 'pending') {
      await this.notifyAdminsArticleSubmitted(post);
    }

    return this.getPostById(id);
  }

  async getAdminArticleReviewQueue(
    query: AdminArticleReviewQuery,
  ): Promise<{ data: Post[]; total: number }> {
    const { page = 1, limit = 20, reviewStatus, search } = query;
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (safePage - 1) * safeLimit;

    const qb = this.postRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.author', 'a')
      .leftJoinAndSelect('p.postTerms', 'pt')
      .leftJoinAndSelect('pt.term', 't')
      .leftJoinAndSelect('t.taxonomy', 'tx')
      .where("LOWER(COALESCE(p.postType, 'article')) = 'article'");

    if (reviewStatus && reviewStatus.toLowerCase() !== 'all') {
      qb.andWhere('LOWER(COALESCE(p.reviewStatus, :noneStatus)) = :reviewStatus', {
        reviewStatus: reviewStatus.toLowerCase(),
        noneStatus: 'none',
      });
    }

    if (search) {
      qb.andWhere('(p.title ILIKE :search OR p.excerpt ILIKE :search)', {
        search: `%${search}%`,
      });
    }

    qb.orderBy(
      `CASE
        WHEN LOWER(COALESCE(p.reviewStatus, 'none')) = 'in_review' THEN 0
        WHEN LOWER(COALESCE(p.reviewStatus, 'none')) = 'rejected' THEN 1
        WHEN LOWER(COALESCE(p.reviewStatus, 'none')) = 'approved' THEN 2
        ELSE 3
      END`,
      'ASC',
    )
      .addOrderBy('p.reviewSubmittedAt', 'DESC', 'NULLS LAST')
      .addOrderBy('p.updatedOn', 'DESC')
      .skip(skip)
      .take(safeLimit);

    const [data, total] = await qb.getManyAndCount();
    return { data: data.map((post) => this.normalizePostRecord(post)), total };
  }

  async getAdminArticleForReview(id: number): Promise<Post> {
    const post = await this.getPostById(id);
    if (!this.isArticlePostType(post.postType)) {
      throw new NotFoundException(`Article #${id} not found`);
    }
    return post;
  }

  async approveArticleByAdmin(adminUserId: number, id: number): Promise<Post> {
    const post = await this.getAdminArticleForReview(id);
    if (this.normalizeReviewStatus(post.reviewStatus) !== 'in_review') {
      throw new ConflictException('Only in-review articles can be approved');
    }

    const now = new Date();

    await this.postRepo.update(id, {
      status: 'published',
      reviewStatus: 'approved',
      isApproved: true,
      reviewedById: adminUserId,
      reviewedAt: now,
      publishedAt: post.publishedAt ?? now,
    } as any);

    await this.notifyAuthorOnModerationDecision({
      post,
      adminUserId,
      approved: true,
    });

    return this.getPostById(id);
  }

  async rejectArticleByAdmin(adminUserId: number, id: number, reviewNotes?: string | null): Promise<Post> {
    const post = await this.getAdminArticleForReview(id);
    if (this.normalizeReviewStatus(post.reviewStatus) !== 'in_review') {
      throw new ConflictException('Only in-review articles can be rejected');
    }

    const now = new Date();
    const normalizedNotes = reviewNotes?.trim() || null;

    await this.postRepo.update(id, {
      status: 'draft',
      reviewStatus: 'rejected',
      isApproved: false,
      reviewedById: adminUserId,
      reviewedAt: now,
      reviewNotes: normalizedNotes,
      publishedAt: null,
    } as any);

    await this.notifyAuthorOnModerationDecision({
      post,
      adminUserId,
      approved: false,
      reviewNotes: normalizedNotes,
    });

    return this.getPostById(id);
  }

  async deletePost(authorId: number, id: number): Promise<void> {
    const post = await this.getPostById(id);
    if (Number(post.authorId) !== authorId) throw new ForbiddenException('Not your post');
    await this.postRepo.remove(post);
  }

  // ── Admin Review Methods ──────────────────────────────────────────────────

  async getAdminArticleReviewQueue(query: { page?: number; limit?: number; status?: string; search?: string }): Promise<{ data: Post[]; total: number }> {
    const { page = 1, limit = 20, status, search } = query;
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (safePage - 1) * safeLimit;

    const qb = this.postRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.author', 'a')
      .leftJoinAndSelect('p.postTerms', 'pt')
      .leftJoinAndSelect('pt.term', 't')
      .leftJoinAndSelect('t.taxonomy', 'tx')
      .where("LOWER(COALESCE(p.postType, 'article')) = 'article'");

    // Filter by status if provided
    if (status && status.toLowerCase() !== 'all') {
      qb.andWhere('LOWER(p.status) = :status', { status: status.toLowerCase() });
    }

    if (search) {
      qb.andWhere('(p.title ILIKE :search OR p.excerpt ILIKE :search)', {
        search: `%${search}%`,
      });
    }

    // Order: pending first, then draft, then published
    qb.orderBy(
      `CASE
        WHEN LOWER(p.status) = 'pending' THEN 0
        WHEN LOWER(p.status) = 'draft' THEN 1
        WHEN LOWER(p.status) = 'published' THEN 2
        ELSE 3
      END`,
      'ASC',
    )
      .addOrderBy('p.updatedOn', 'DESC')
      .skip(skip)
      .take(safeLimit);

    const [data, total] = await qb.getManyAndCount();
    return { data: data.map((post) => this.normalizePostRecord(post)), total };
  }

  async approveArticleByAdmin(adminUserId: number, id: number): Promise<Post> {
    const post = await this.getPostById(id);
    
    if (!this.isArticlePostType(post.postType)) {
      throw new NotFoundException(`Article #${id} not found`);
    }

    if (post.status?.toLowerCase() !== 'pending') {
      throw new ConflictException('Only pending articles can be approved');
    }

    const now = new Date();

    await this.postRepo.update(id, {
      status: 'published',
      publishedAt: now,
    });

    // Notify author that article was approved
    try {
      await this.notificationService.createForUser({
        userId: Number(post.authorId),
        senderId: adminUserId,
        type: NotificationTypeId.ARTICLE_APPROVED,
        subject: 'Article approved and published',
        message: `Your article "${post.title}" is now live.`,
      });

      await this.emailNotificationService.sendToUserByTag({
        userId: Number(post.authorId),
        customTag: EmailCustomTags.AUTHOR_ARTICLE_APPROVED,
        role: 'AUTHOR',
        variables: {
          article_title: post.title,
        },
        eventName: 'article_approved',
        entityId: `${post.id}`,
        featureFlagKey: 'EMAIL_FEATURE_RESOURCES_ENABLED',
      });
    } catch (error) {
      this.logger.error('Failed to notify author about article approval', error?.stack ?? error);
    }

    return this.getPostById(id);
  }

  async rejectArticleByAdmin(adminUserId: number, id: number, reason?: string): Promise<Post> {
    const post = await this.getPostById(id);
    
    if (!this.isArticlePostType(post.postType)) {
      throw new NotFoundException(`Article #${id} not found`);
    }

    if (post.status?.toLowerCase() !== 'pending') {
      throw new ConflictException('Only pending articles can be rejected');
    }

    await this.postRepo.update(id, {
      status: 'draft', // Send back to draft so author can edit
    });

    // Notify author that article was rejected
    try {
      const message = reason
        ? `Your article "${post.title}" was rejected. Reason: ${reason}`
        : `Your article "${post.title}" was rejected. Please update and resubmit.`;

      await this.notificationService.createForUser({
        userId: Number(post.authorId),
        senderId: adminUserId,
        type: NotificationTypeId.ARTICLE_REJECTED,
        subject: 'Article review completed',
        message,
      });

      await this.emailNotificationService.sendToUserByTag({
        userId: Number(post.authorId),
        customTag: EmailCustomTags.AUTHOR_ARTICLE_REJECTED,
        role: 'AUTHOR',
        variables: {
          article_title: post.title,
          review_notes: reason || '',
        },
        eventName: 'article_rejected',
        entityId: `${post.id}`,
        featureFlagKey: 'EMAIL_FEATURE_RESOURCES_ENABLED',
      });
    } catch (error) {
      this.logger.error('Failed to notify author about article rejection', error?.stack ?? error);
    }

    return this.getPostById(id);
  }

  // ── Public Reads ──────────────────────────────────────────────────────────

  async getPublicPosts(query: PostQueryDto): Promise<{ data: Post[]; total: number }> {
    const { page = 1, limit = 12, postType, search, tag, categoryId, sortBy, authorId } = query;
    const skip = (page - 1) * limit;

    const postColumns = await this.getPostColumns();
    const hasReviewStatus = postColumns.has('review_status');
    const hasIsApproved = postColumns.has('is_approved');
    const hasPublishedAt = postColumns.has('published_at');
    const hasViewCount = postColumns.has('view_count');
    const selectColumns = this.buildPublicPostSelectColumns(postColumns);

    const qb = this.postRepo.createQueryBuilder('p')
      .select(selectColumns.length > 0 ? selectColumns : ['p.id'])
      .leftJoinAndSelect('p.postTerms', 'pt')
      .leftJoinAndSelect('pt.term', 't')
      .leftJoinAndSelect('p.author', 'a')
      .where('p.status = :status', { status: 'published' })
      .skip(skip)
      .take(limit);

    if (hasReviewStatus && hasIsApproved) {
      qb.andWhere(
        `(
          LOWER(COALESCE(p.postType, 'article')) != 'article'
          OR LOWER(COALESCE(p.reviewStatus, :noneStatus)) = :approvedStatus
          OR p.isApproved = true
        )`,
        { noneStatus: 'none', approvedStatus: 'approved' },
      );
    } else if (hasReviewStatus) {
      qb.andWhere(
        `(
          LOWER(COALESCE(p.postType, 'article')) != 'article'
          OR LOWER(COALESCE(p.reviewStatus, :noneStatus)) = :approvedStatus
        )`,
        { noneStatus: 'none', approvedStatus: 'approved' },
      );
    } else if (hasIsApproved) {
      qb.andWhere(
        `(
          LOWER(COALESCE(p.postType, 'article')) != 'article'
          OR p.isApproved = true
        )`,
      );
    }

    if (sortBy === 'trending' && hasViewCount) {
      qb.orderBy('p.viewCount', 'DESC');
    } else if (hasPublishedAt) {
      qb.orderBy('p.publishedAt', 'DESC');
    } else {
      qb.orderBy('p.createdOn', 'DESC');
    }

    if (postType) qb.andWhere('p.postType = :postType', { postType });
    if (search) qb.andWhere('(p.title ILIKE :search OR p.excerpt ILIKE :search)', { search: `%${search}%` });
    if (tag) qb.andWhere('t.slug = :tag', { tag });
    if (categoryId) qb.andWhere('pt.termId = :categoryId', { categoryId });
    if (authorId) qb.andWhere('p.authorId = :authorId', { authorId });

    const [data, total] = await qb.getManyAndCount();
    return { data: data.map((post) => this.stripPostBodyForListing(post)), total };
  }

  // ── Public Terms ────────────────────────────────────────────────────────

  async getPublicTerms(postType?: string): Promise<{ id: number; name: string; slug: string; taxonomyCode: string }[]> {
    if (postType) {
      // Return only terms actually used on published posts of this type
      const rows: { id: number; name: string; slug: string; taxonomyCode: string }[] =
        await this.postTermRepo.query(
          `SELECT DISTINCT t.id, t.name, t.slug, tx.code AS "taxonomyCode"
           FROM cp.post_terms pt
           JOIN cp.terms t ON t.id = pt.term_id
           JOIN cp.taxonomies tx ON tx.id = t.taxonomy_id
           JOIN cp.posts p ON p.id = pt.post_id
           WHERE LOWER(p.post_type) = LOWER($1)
           ORDER BY t.name`,
          [postType],
        );
      return rows;
    }
    const terms = await this.termRepo.find({ relations: ['taxonomy'], order: { name: 'ASC' } });
    return terms.map((t) => ({
      id: t.id,
      name: t.name,
      slug: t.slug,
      taxonomyCode: t.taxonomy?.code ?? 'tag',
    }));
  }

  // ── View deduplication ───────────────────────────────────────────────────
  // key: "u:<userId>:<postId>" or "i:<ip>:<postId>"  →  timestamp of last counted view
  private readonly viewCache = new Map<string, number>();
  private static readonly VIEW_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours — count once per daily visitor

  private isBot(ua?: string): boolean {
    if (!ua) return false;
    const botPatterns = [
      /bot/i, /spider/i, /crawl/i, /slurp/i, /lighthouse/i, /mediapartners/i,
      /adsbot/i, /headless/i, /pingdom/i, /monitoring/i
    ];
    return botPatterns.some(p => p.test(ua));
  }

  async incrementViewCount(postId: number, visitorIp?: string): Promise<void> {
    if (visitorIp) {
      const key = `${visitorIp}:${postId}`;
      const now = Date.now();
      const last = this.viewCache.get(key) ?? 0;
      if (now - last < PostService.VIEW_WINDOW_MS) return; // already counted within the window
      this.viewCache.set(key, now);
      // Periodically prune stale entries so the Map doesn't grow indefinitely
      if (this.viewCache.size > 50_000) {
        for (const [k, ts] of this.viewCache) {
          if (now - ts > PostService.VIEW_WINDOW_MS) this.viewCache.delete(k);
        }
      }
    }
    await this.postRepo.increment({ id: postId }, 'viewCount', 1);
  }

  // ── Likes ─────────────────────────────────────────────────────────────────

  async toggleLike(userId: number, postId: number): Promise<{ liked: boolean; likeCount: number }> {
    const post = await this.postRepo.findOneOrFail({ where: { id: postId } });
    const existing = await this.likeRepo.findOne({ where: { userId, postId } });

    if (existing) {
      await this.likeRepo.remove(existing);
      const newCount = await this.likeRepo.count({ where: { postId } });
      await this.postRepo.update(postId, { likeCount: newCount });
      return { liked: false, likeCount: newCount };
    }

    await this.likeRepo.save(this.likeRepo.create({ userId, postId }));
    const newCount = await this.likeRepo.count({ where: { postId } });
    await this.postRepo.update(postId, { likeCount: newCount });
    return { liked: true, likeCount: newCount };
  }

  async getUserLike(userId: number, postId: number): Promise<boolean> {
    const like = await this.likeRepo.findOne({ where: { userId, postId } });
    return !!like;
  }

  // ── Comments ──────────────────────────────────────────────────────────────

  async addComment(userId: number, postId: number, dto: CreateCommentDto): Promise<Comment> {
    const post = await this.postRepo.findOneOrFail({ where: { id: postId } });
    if (!post.enableComments) throw new ForbiddenException('Comments are disabled on this post');

    const comment = this.commentRepo.create({
      userId,
      postId,
      content: dto.content,
      parentId: dto.parentId ?? null,
    });
    const saved = await this.commentRepo.save(comment) as Comment;
    // keep commentCount in sync
    const count = await this.commentRepo.count({ where: { postId } });
    await this.postRepo.update(postId, { commentCount: count });
    return this.commentRepo.findOne({ where: { id: saved.id }, relations: ['user'] }) as Promise<Comment>;
  }

  async getComments(postId: number): Promise<Comment[]> {
    try {
      return await this.commentRepo.find({
        where: { postId, isApproved: true },
        relations: ['user'],
        order: { createdOn: 'DESC' },
      });
    } catch {
      // Fallback if is_approved column doesn't exist yet (pre-migration)
      return this.commentRepo.find({
        where: { postId },
        relations: ['user'],
        order: { createdOn: 'DESC' },
      });
    }
  }

  async deleteComment(userId: number, commentId: number): Promise<void> {
    const comment = await this.commentRepo.findOne({ where: { id: commentId } });
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.userId !== userId) throw new ForbiddenException('Not your comment');
    await this.commentRepo.remove(comment);
  }

  // ── Followers ─────────────────────────────────────────────────────────────

  async toggleFollow(followerId: number, followingId: number): Promise<{ following: boolean; followersCount: number }> {
    if (followerId === followingId) throw new ForbiddenException('Cannot follow yourself');
    const existing = await this.followerRepo.findOne({ where: { followerId, followingId } });
    if (existing) {
      await this.followerRepo.remove(existing);
      const followersCount = await this.followerRepo.count({ where: { followingId } });
      return { following: false, followersCount };
    }
    await this.followerRepo.save(this.followerRepo.create({ followerId, followingId }));
    const followersCount = await this.followerRepo.count({ where: { followingId } });
    return { following: true, followersCount };
  }

  async isFollowing(followerId: number, followingId: number): Promise<boolean> {
    const f = await this.followerRepo.findOne({ where: { followerId, followingId } });
    return !!f;
  }

  async getFollowersCount(authorId: number): Promise<number> {
    return this.followerRepo.count({ where: { followingId: authorId } });
  }

  async getFollowingCount(userId: number): Promise<number> {
    return this.followerRepo.count({ where: { followerId: userId } });
  }
}
