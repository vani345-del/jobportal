import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike, DataSource } from 'typeorm';
import { Post } from '../entities/post.entity';
import { PostTerm } from '../entities/post-term.entity';
import { Term } from '../entities/term.entity';
import { Taxonomy } from '../entities/taxonomy.entity';
import { Like as LikeEntity } from '../entities/like.entity';
import { Comment } from '../entities/comment.entity';
import { Follower } from '../entities/follower.entity';
import { CreatePostDto } from '../dto/create-post.dto';
import { UpdatePostDto } from '../dto/update-post.dto';
import { PostQueryDto } from '../dto/post-query.dto';
import { CreateCommentDto } from '../dto/create-comment.dto';

@Injectable()
export class PostService {
  private readonly logger = new Logger(PostService.name);

  constructor(
    @InjectRepository(Post) private postRepo: Repository<Post>,
    @InjectRepository(PostTerm) private postTermRepo: Repository<PostTerm>,
    @InjectRepository(Term) private termRepo: Repository<Term>,
    @InjectRepository(Taxonomy) private taxonomyRepo: Repository<Taxonomy>,
    @InjectRepository(LikeEntity) private likeRepo: Repository<LikeEntity>,
    @InjectRepository(Comment) private commentRepo: Repository<Comment>,
    @InjectRepository(Follower) private followerRepo: Repository<Follower>,
    private dataSource: DataSource,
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

  // ── Author CRUD ───────────────────────────────────────────────────────────

  async createPost(authorId: number, dto: CreatePostDto): Promise<Post> {
    const baseSlug = dto.slug ? dto.slug : this.generateSlug(dto.title);
    const slug = await this.ensureUniqueSlug(baseSlug);

    const post = this.postRepo.create({
      authorId,
      title: dto.title,
      slug,
      excerpt: dto.excerpt ?? null,
      contentHtml: dto.contentHtml ?? null,
      contentJson: dto.contentJson ?? null,
      thumbnailUrl: dto.thumbnailUrl ?? null,
      postType: dto.postType ?? 'article',
      status: (dto.status ?? 'draft').toLowerCase(),
      enableComments: dto.enableComments ?? true,
      readTimeMinutes: dto.contentHtml ? this.calcReadTime(dto.contentHtml) : (dto.readTimeMinutes ?? null),
      publishedAt: dto.status?.toLowerCase() === 'published' ? new Date() : null,
    });
    const saved = await this.postRepo.save(post);

    if ((dto.categorySlugs?.length ?? 0) > 0 || (dto.tagSlugs?.length ?? 0) > 0) {
      await this.syncPostTerms(saved.id, dto.categorySlugs ?? [], dto.tagSlugs ?? []);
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
    return { data, total };
  }

  async getPostById(id: number): Promise<Post> {
    const post = await this.postRepo.findOne({
      where: { id },
      relations: ['postTerms', 'postTerms.term', 'postTerms.term.taxonomy', 'author'],
    });
    if (!post) throw new NotFoundException(`Post #${id} not found`);
    return post;
  }

  async getPostBySlug(slug: string): Promise<Post> {
    const post = await this.postRepo.findOne({
      where: { slug },
      relations: ['postTerms', 'postTerms.term', 'postTerms.term.taxonomy', 'author'],
    });
    if (!post) throw new NotFoundException(`Post with slug "${slug}" not found`);
    return post;
  }

  async updatePost(authorId: number, id: number, dto: UpdatePostDto): Promise<Post> {
    const post = await this.getPostById(id);
    if (Number(post.authorId) !== authorId) throw new ForbiddenException('Not your post');

    if (dto.slug && dto.slug !== post.slug) {
      dto.slug = await this.ensureUniqueSlug(dto.slug, id);
    }

    const incomingStatus = dto.status?.toLowerCase();
    const currentStatus = post.status?.toLowerCase();

    if (dto.categorySlugs !== undefined || dto.tagSlugs !== undefined) {
      await this.syncPostTerms(id, dto.categorySlugs ?? [], dto.tagSlugs ?? []);
    }

    const readTimeMinutes = dto.contentHtml ? this.calcReadTime(dto.contentHtml) : post.readTimeMinutes;
    const publishedAt = (incomingStatus === 'published' && currentStatus !== 'published')
      ? new Date()
      : post.publishedAt;

    // Use postRepo.update() (direct SQL UPDATE) instead of save() to avoid
    // TypeORM cascade-nulling the post_terms FK on the loaded relation snapshot
    await this.postRepo.update(id, {
      title: dto.title ?? post.title,
      slug: dto.slug ?? post.slug,
      excerpt: dto.excerpt ?? post.excerpt,
      contentHtml: dto.contentHtml ?? post.contentHtml,
      contentJson: dto.contentJson ?? post.contentJson,
      thumbnailUrl: dto.thumbnailUrl ?? post.thumbnailUrl,
      status: (dto.status ? dto.status.toLowerCase() : post.status) as any,
      enableComments: dto.enableComments ?? post.enableComments,
      readTimeMinutes,
      publishedAt,
    } as any);
    return this.getPostById(id);
  }

  async deletePost(authorId: number, id: number): Promise<void> {
    const post = await this.getPostById(id);
    if (Number(post.authorId) !== authorId) throw new ForbiddenException('Not your post');
    await this.postRepo.remove(post);
  }

  // ── Public Reads ──────────────────────────────────────────────────────────

  async getPublicPosts(query: PostQueryDto): Promise<{ data: Post[]; total: number }> {
    const { page = 1, limit = 12, postType, search, tag, categoryId, sortBy, authorId } = query;
    const skip = (page - 1) * limit;

    const qb = this.postRepo.createQueryBuilder('p')
      .leftJoinAndSelect('p.postTerms', 'pt')
      .leftJoinAndSelect('pt.term', 't')
      .leftJoinAndSelect('p.author', 'a')
      .where('p.status = :status', { status: 'published' })
      .orderBy(sortBy === 'trending' ? 'p.viewCount' : 'p.publishedAt', 'DESC')
      .skip(skip)
      .take(limit);

    if (postType) qb.andWhere('p.postType = :postType', { postType });
    if (search) qb.andWhere('(p.title ILIKE :search OR p.excerpt ILIKE :search)', { search: `%${search}%` });
    if (tag) qb.andWhere('t.slug = :tag', { tag });
    if (categoryId) qb.andWhere('pt.termId = :categoryId', { categoryId });
    if (authorId) qb.andWhere('p.authorId = :authorId', { authorId });

    const [data, total] = await qb.getManyAndCount();
    return { data, total };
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
