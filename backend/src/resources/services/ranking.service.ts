import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Post, PostSubscriptionPlan } from '../entities/post.entity';
import { ListPost } from '../entities/list-post.entity';
import { ListItem } from '../entities/list-item.entity';
import { PostTerm } from '../entities/post-term.entity';
import { Term } from '../entities/term.entity';
import { Taxonomy } from '../entities/taxonomy.entity';
import {
  CreateRankingDto,
  UpsertRankingItemsDto,
} from '../dto/create-ranking.dto';
import { PostQueryDto } from '../dto/post-query.dto';

@Injectable()
export class RankingService {
  private readonly logger = new Logger(RankingService.name);

  constructor(
    @InjectRepository(Post) private postRepo: Repository<Post>,
    @InjectRepository(ListPost) private listPostRepo: Repository<ListPost>,
    @InjectRepository(ListItem) private listItemRepo: Repository<ListItem>,
    @InjectRepository(PostTerm) private postTermRepo: Repository<PostTerm>,
    @InjectRepository(Term) private termRepo: Repository<Term>,
    @InjectRepository(Taxonomy) private taxonomyRepo: Repository<Taxonomy>,
    @InjectDataSource() private dataSource: DataSource,
  ) {}

  private async enrichItemsWithCompanyData(
    items: ListItem[],
  ): Promise<(ListItem & { companyData: any })[]> {
    const companyIds = items
      .map((i) => i.companyId)
      .filter(Boolean) as number[];
    if (companyIds.length === 0)
      return items.map((i) => ({ ...i, companyData: null }));

    const companies: any[] = await this.dataSource.query(
      `SELECT id, company_name, logo_url, about_company, company_size, website, career_page, image_urls, company_type
       FROM api.companies WHERE id = ANY($1::bigint[])`,
      [companyIds],
    );

    const map = new Map<number, any>(companies.map((c) => [Number(c.id), c]));
    return items.map((item) => ({
      ...item,
      companyData: item.companyId
        ? (map.get(Number(item.companyId)) ?? null)
        : null,
    }));
  }

  private async getOrCreateTerm(
    slug: string,
    taxonomyCode: string,
  ): Promise<Term> {
    const existing = await this.termRepo.findOne({ where: { slug } });
    if (existing) return existing;
    let taxonomy = await this.taxonomyRepo.findOne({
      where: { code: taxonomyCode },
    });
    if (!taxonomy) {
      taxonomy = await this.taxonomyRepo.save(
        this.taxonomyRepo.create({ code: taxonomyCode }),
      );
    }
    const name = slug
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    return this.termRepo.save(
      this.termRepo.create({ slug, name, taxonomyId: taxonomy.id }),
    );
  }

  private normalizeSubscriptionPlan(
    plan?: string | null,
  ): PostSubscriptionPlan {
    const normalized = String(plan ?? '')
      .trim()
      .toLowerCase();
    if (normalized === 'basic') return 'basic';
    if (normalized === 'pro' || normalized === 'premium') return 'pro';
    return 'free';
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
      if (!seen.has(term.id)) {
        seen.add(term.id);
        rows.push({ postId, termId: term.id });
      }
    }
    for (const slug of tagSlugs) {
      const term = await this.getOrCreateTerm(slug, 'tag');
      if (!seen.has(term.id)) {
        seen.add(term.id);
        rows.push({ postId, termId: term.id });
      }
    }
    if (rows.length > 0) {
      await this.postTermRepo.insert(rows);
    }
  }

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

  private async ensureUniqueSlug(
    base: string,
    excludeId?: number,
  ): Promise<string> {
    let slug = base;
    let counter = 1;
    while (true) {
      const existing = await this.postRepo.findOne({ where: { slug } });
      if (!existing || existing.id === excludeId) break;
      slug = `${base}-${counter++}`;
    }
    return slug;
  }

  async createRanking(authorId: number, dto: CreateRankingDto): Promise<Post> {
    const baseSlug = dto.slug ?? this.generateSlug(dto.title);
    const slug = await this.ensureUniqueSlug(baseSlug);

    const post = await this.postRepo.save(
      this.postRepo.create({
        authorId,
        title: dto.title,
        slug,
        excerpt: dto.excerpt ?? null,
        thumbnailUrl: dto.thumbnailUrl ?? null,
        contentHtml: dto.contentHtml ?? null,
        postType: 'ranking',
        status: dto.status ?? 'draft',
        enableComments: dto.enableComments ?? true,
        subscriptionPlan: this.normalizeSubscriptionPlan(dto.subscriptionPlan),
        publishedAt: dto.status === 'published' ? new Date() : null,
        pdfUrl: dto.pdfUrl ?? null,
        pdfLabel: dto.pdfLabel ?? null,
      }),
    );

    await this.listPostRepo.save(
      this.listPostRepo.create({
        postId: post.id,
        listYear: dto.listYear ?? null,
        scope: dto.scope ?? null,
      }),
    );

    if (
      (dto.categorySlugs?.length ?? 0) > 0 ||
      (dto.tagSlugs?.length ?? 0) > 0
    ) {
      await this.syncPostTerms(
        post.id,
        dto.categorySlugs ?? [],
        dto.tagSlugs ?? [],
      );
    }

    return this.postRepo.findOne({
      where: { id: post.id },
      relations: [
        'listPosts',
        'postTerms',
        'postTerms.term',
        'postTerms.term.taxonomy',
      ],
    }) as Promise<Post>;
  }

  async updateRanking(
    authorId: number,
    postId: number,
    dto: CreateRankingDto,
  ): Promise<Post> {
    const post = await this.postRepo.findOne({
      where: { id: postId, postType: 'ranking' },
    });
    if (!post) throw new NotFoundException(`Ranking #${postId} not found`);
    if (Number(post.authorId) !== authorId)
      throw new ForbiddenException('Not your ranking');

    if (dto.title !== undefined) post.title = dto.title;
    if (dto.slug !== undefined) post.slug = dto.slug;
    if (dto.excerpt !== undefined) post.excerpt = dto.excerpt ?? null;
    if (dto.thumbnailUrl !== undefined)
      post.thumbnailUrl = dto.thumbnailUrl ?? null;
    if (dto.contentHtml !== undefined)
      post.contentHtml = dto.contentHtml ?? null;
    if (dto.enableComments !== undefined)
      post.enableComments = dto.enableComments;
    if (dto.subscriptionPlan !== undefined) {
      post.subscriptionPlan = this.normalizeSubscriptionPlan(
        dto.subscriptionPlan,
      );
    }
    if (dto.pdfUrl !== undefined) (post as any).pdfUrl = dto.pdfUrl ?? null;
    if (dto.pdfLabel !== undefined)
      (post as any).pdfLabel = dto.pdfLabel ?? null;
    if (dto.status !== undefined) {
      post.status = dto.status;
      if (dto.status === 'published' && !post.publishedAt)
        post.publishedAt = new Date();
    }
    await this.postRepo.save(post);

    const listPost = await this.listPostRepo.findOne({ where: { postId } });
    if (listPost) {
      const lpUpdate: any = {};
      if (dto.listYear !== undefined) lpUpdate.listYear = dto.listYear;
      if (dto.scope !== undefined) lpUpdate.scope = dto.scope;
      if (Object.keys(lpUpdate).length)
        await this.listPostRepo.update({ postId }, lpUpdate);
    }

    if (dto.tagSlugs !== undefined || dto.categorySlugs !== undefined) {
      await this.syncPostTerms(
        postId,
        dto.categorySlugs ?? [],
        dto.tagSlugs ?? [],
      );
    }

    return this.postRepo.findOne({
      where: { id: postId },
      relations: [
        'listPosts',
        'postTerms',
        'postTerms.term',
        'postTerms.term.taxonomy',
      ],
    }) as Promise<Post>;
  }

  async upsertRankingItems(
    postId: number,
    dto: UpsertRankingItemsDto,
  ): Promise<ListItem[]> {
    const listPost = await this.listPostRepo.findOne({ where: { postId } });
    if (!listPost)
      throw new NotFoundException(`ListPost for post #${postId} not found`);

    // Cast bigint string → number to avoid pg type-mismatch errors
    const listPostId = Number(listPost.postId);

    // Remove existing items
    await this.listItemRepo.delete({ listPostId });

    if (!dto.items?.length) return [];

    const items = dto.items.map((item) =>
      this.listItemRepo.create({
        listPostId,
        position: item.position,
        companyId: item.companyId ? Number(item.companyId) : null,
        label: item.label ?? null,
        subtitle: item.subtitle ?? null,
        url: item.url ?? null,
        snapshot: item.snapshot ?? null,
        metrics: item.metrics ?? null,
        jobId: item.jobId ?? null,
      }),
    );
    return this.listItemRepo.save(items);
  }

  async getRankingWithItems(
    postId: number,
  ): Promise<{ post: Post; items: any[] }> {
    const post = await this.postRepo.findOne({
      where: { id: postId },
      relations: [
        'author',
        'postTerms',
        'postTerms.term',
        'postTerms.term.taxonomy',
      ],
    });
    if (!post) throw new NotFoundException(`Post #${postId} not found`);

    const listPost = await this.listPostRepo.findOne({ where: { postId } });
    if (!listPost) return { post, items: [] };

    const items = await this.listItemRepo.find({
      where: { listPostId: listPost.postId },
      order: { position: 'ASC' },
    });

    const enriched = await this.enrichItemsWithCompanyData(items);
    return { post, items: enriched };
  }

  async getRankingBySlug(slug: string): Promise<{ post: Post; items: any[] }> {
    const post = await this.postRepo.findOne({
      where: { slug, postType: 'ranking', status: 'published' },
      relations: ['author', 'postTerms', 'postTerms.term'],
    });
    if (!post)
      throw new NotFoundException(`Ranking with slug "${slug}" not found`);
    return this.getRankingWithItems(post.id);
  }

  async getPublicRankings(
    query: PostQueryDto,
  ): Promise<{ data: Post[]; total: number }> {
    try {
      const { page = 1, limit = 12, search, sortBy } = query;
      const skip = (page - 1) * limit;

      this.logger.log(
        `getPublicRankings called with page=${page}, limit=${limit}, search=${search}, sortBy=${sortBy}`,
      );

      const qb = this.postRepo
        .createQueryBuilder('p')
        .leftJoinAndSelect('p.author', 'a')
        .where('p.postType = :type', { type: 'ranking' })
        .andWhere('p.status = :status', { status: 'published' })
        .skip(skip)
        .take(limit);

      if (sortBy === 'trending') {
        qb.orderBy('p.viewCount', 'DESC');
      } else {
        qb.orderBy('p.publishedAt', 'DESC');
      }

      if (search)
        qb.andWhere('p.title ILIKE :search', { search: `%${search}%` });

      this.logger.log('Executing query...');
      const [data, total] = await qb.getManyAndCount();
      this.logger.log(`Query returned ${data.length} posts, total: ${total}`);

      // Load relations separately to avoid complex join issues
      for (const post of data) {
        try {
          post.postTerms = await this.postTermRepo.find({
            where: { postId: post.id },
            relations: ['term', 'term.taxonomy'],
          });
        } catch (err) {
          this.logger.warn(
            `Failed to load postTerms for post ${post.id}: ${err.message}`,
          );
          post.postTerms = [];
        }

        try {
          const listPost = await this.listPostRepo.findOne({
            where: { postId: post.id },
          });
          post.listPosts = listPost ? [listPost] : [];
        } catch (err) {
          this.logger.warn(
            `Failed to load listPost for post ${post.id}: ${err.message}`,
          );
          post.listPosts = [];
        }
      }

      this.logger.log('Successfully loaded all relations');
      return { data, total };
    } catch (error) {
      this.logger.error(
        `Error in getPublicRankings: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  async getAuthorRankings(
    authorId: number,
    query: PostQueryDto,
  ): Promise<{ data: Post[]; total: number }> {
    const { page = 1, limit = 20, status, search } = query;
    const skip = (page - 1) * limit;

    const qb = this.postRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.listPosts', 'lp')
      .where('p.authorId = :authorId', { authorId })
      .andWhere('p.postType = :type', { type: 'ranking' })
      .orderBy('p.createdOn', 'DESC')
      .skip(skip)
      .take(limit);

    if (status) qb.andWhere('p.status = :status', { status });
    if (search) qb.andWhere('p.title ILIKE :search', { search: `%${search}%` });

    const [data, total] = await qb.getManyAndCount();
    return { data, total };
  }
}
