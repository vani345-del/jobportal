import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Post, PostSubscriptionPlan } from '../entities/post.entity';
import { PostTerm } from '../entities/post-term.entity';
import { Term } from '../entities/term.entity';
import { CreatePostDto } from '../dto/create-post.dto';
import { UpdatePostDto } from '../dto/update-post.dto';
import { PostQueryDto } from '../dto/post-query.dto';
import * as createDOMPurify from 'isomorphic-dompurify';
import * as puppeteer from 'puppeteer';

@Injectable()
export class InterviewService {
  private readonly logger = new Logger(InterviewService.name);

  constructor(
    @InjectRepository(Post) private postRepo: Repository<Post>,
    @InjectRepository(PostTerm) private postTermRepo: Repository<PostTerm>,
    @InjectRepository(Term) private termRepo: Repository<Term>,
  ) {}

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
    const noCode = html
      .replace(/<pre[^>]*>.*?<\/pre>/gis, '')
      .replace(/<code[^>]*>.*?<\/code>/gis, '');
    const text = noCode.replace(/<[^>]+>/g, ' ');
    const words = text.split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / wordsPerMinute));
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

  private async syncTags(postId: number, tagSlugs: string[]): Promise<void> {
    await this.postTermRepo.delete({ postId });
    for (const slug of tagSlugs) {
      const term = await this.termRepo.findOne({ where: { slug } });
      if (!term) continue; // skip unknown tags — taxonomy_id is NOT NULL so we can't auto-create
      await this.postTermRepo.save(
        this.postTermRepo.create({ postId, termId: term.id }),
      );
    }
  }

  async createInterview(authorId: number, dto: CreatePostDto): Promise<Post> {
    const baseSlug = dto.slug ?? this.generateSlug(dto.title);
    const slug = await this.ensureUniqueSlug(baseSlug);

    const post = await this.postRepo.save(
      this.postRepo.create({
        authorId,
        title: dto.title,
        slug,
        excerpt: dto.excerpt ?? null,
        contentHtml: dto.contentHtml ?? null,
        contentJson: dto.contentJson ?? null,
        thumbnailUrl: dto.thumbnailUrl ?? null,
        postType: 'interview',
        status: dto.status ?? 'draft',
        enableComments: dto.enableComments ?? true,
        subscriptionPlan: this.normalizeSubscriptionPlan(dto.subscriptionPlan),
        readTimeMinutes: dto.contentHtml
          ? this.calcReadTime(dto.contentHtml)
          : null,
        publishedAt: dto.status === 'published' ? new Date() : null,
        pdfUrl: (dto as any).pdfUrl ?? null,
        pdfLabel: (dto as any).pdfLabel ?? null,
      }),
    );

    if (dto.tagSlugs?.length) {
      await this.syncTags(post.id, dto.tagSlugs);
    }

    return this.postRepo.findOne({
      where: { id: post.id },
      relations: ['postTerms', 'postTerms.term', 'author'],
    }) as Promise<Post>;
  }

  async getPublicInterviews(
    query: PostQueryDto,
  ): Promise<{ data: Post[]; total: number }> {
    const { page = 1, limit = 12, search, tag, sortBy } = query;
    const skip = (page - 1) * limit;

    const qb = this.postRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.author', 'a')
      .leftJoinAndSelect('p.postTerms', 'pt')
      .leftJoinAndSelect('pt.term', 't')
      .where('p.postType = :type', { type: 'interview' })
      .andWhere('p.status = :status', { status: 'published' });

    if (sortBy === 'trending') {
      qb.orderBy('p.viewCount', 'DESC');
    } else {
      qb.orderBy('p.publishedAt', 'DESC');
    }

    qb.skip(skip).take(limit);

    if (search) qb.andWhere('p.title ILIKE :search', { search: `%${search}%` });
    if (tag) qb.andWhere('t.slug = :tag', { tag });

    const [data, total] = await qb.getManyAndCount();
    return { data, total };
  }

  async getInterviewBySlug(slug: string): Promise<Post> {
    const post = await this.postRepo.findOne({
      where: { slug, postType: 'interview', status: 'published' },
      relations: ['author', 'postTerms', 'postTerms.term'],
    });
    if (!post)
      throw new NotFoundException(
        `Interview guide with slug "${slug}" not found`,
      );
    return post;
  }

  async getAuthorInterviews(
    authorId: number,
    query: PostQueryDto,
  ): Promise<{ data: Post[]; total: number }> {
    const { page = 1, limit = 20, status, search } = query;
    const skip = (page - 1) * limit;

    const qb = this.postRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.postTerms', 'pt')
      .leftJoinAndSelect('pt.term', 't')
      .where('p.authorId = :authorId', { authorId })
      .andWhere('p.postType = :type', { type: 'interview' })
      .orderBy('p.createdOn', 'DESC')
      .skip(skip)
      .take(limit);

    if (status) qb.andWhere('p.status = :status', { status });
    if (search) qb.andWhere('p.title ILIKE :search', { search: `%${search}%` });

    const [data, total] = await qb.getManyAndCount();
    return { data, total };
  }

  async updateInterview(
    authorId: number,
    id: number,
    dto: UpdatePostDto,
  ): Promise<Post> {
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Interview guide not found');
    if (Number(post.authorId) !== authorId)
      throw new ForbiddenException('Not your content');

    if (dto.status === 'published' && post.status !== 'published') {
      (post as any).publishedAt = new Date();
    }

    if (dto.tagSlugs !== undefined) {
      await this.syncTags(id, dto.tagSlugs);
    }

    if (dto.contentHtml) {
      post.readTimeMinutes = this.calcReadTime(dto.contentHtml);
    }

    Object.assign(post, {
      title: dto.title ?? post.title,
      excerpt: dto.excerpt ?? post.excerpt,
      contentHtml: dto.contentHtml ?? post.contentHtml,
      contentJson: dto.contentJson ?? post.contentJson,
      thumbnailUrl: dto.thumbnailUrl ?? post.thumbnailUrl,
      status: dto.status ?? post.status,
      enableComments: dto.enableComments ?? post.enableComments,
      subscriptionPlan:
        dto.subscriptionPlan !== undefined
          ? this.normalizeSubscriptionPlan(dto.subscriptionPlan)
          : this.normalizeSubscriptionPlan(post.subscriptionPlan),
      pdfUrl:
        (dto as any).pdfUrl !== undefined
          ? ((dto as any).pdfUrl ?? null)
          : (post as any).pdfUrl,
      pdfLabel:
        (dto as any).pdfLabel !== undefined
          ? ((dto as any).pdfLabel ?? null)
          : (post as any).pdfLabel,
    });

    await this.postRepo.save(post);
    return this.postRepo.findOne({
      where: { id },
      relations: ['postTerms', 'postTerms.term', 'author'],
    }) as Promise<Post>;
  }

  // ── PDF generation ──────────────────────────────────────────────────────
  async generateInterviewPdf(slug: string): Promise<Buffer> {
    const post = await this.postRepo.findOne({
      where: { slug, postType: 'interview' },
      relations: ['author'],
    });
    if (!post)
      throw new NotFoundException(
        `Interview guide with slug "${slug}" not found`,
      );

    const chapters: any[] = (post.contentJson as any)?.chapters ?? [];
    const html = this.buildInterviewPdfHtml(
      post.title,
      post.excerpt,
      chapters,
      post['publishedAt'],
    );

    const execPath = process.env.PUPPETEER_EXECUTABLE_PATH;
    const browser = await (puppeteer.default ?? puppeteer).launch({
      headless: true,
      executablePath: execPath || undefined,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
      ],
    });
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'domcontentloaded' });
      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
      });
      return Buffer.from(pdf);
    } finally {
      await browser.close();
    }
  }

  private buildInterviewPdfHtml(
    title: string,
    excerpt: string | null,
    chapters: any[],
    publishedAt?: Date | string | null,
  ): string {
    const DOMPurify = (createDOMPurify as any).default ?? createDOMPurify;
    const esc = (s: string) =>
      (s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const date = publishedAt
      ? new Date(publishedAt).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : new Date().getFullYear().toString();

    // ── Table of Contents ────────────────────────────────────────────────
    const tocHtml = chapters.length
      ? `<div class="toc">
          <h2 class="section-heading">Table of Contents</h2>
          ${chapters
            .map(
              (ch, i) =>
                `<div class="toc-row">
               <span class="toc-num">${i + 1}.</span>
               <span class="toc-title">${esc(ch.title ?? 'Untitled')}</span>
             </div>`,
            )
            .join('')}
        </div>`
      : '';

    // ── Chapters ─────────────────────────────────────────────────────────
    const chaptersHtml = chapters
      .map((ch, ci) => {
        const questionsHtml = (ch.topics ?? [])
          .map((t: any, qi: number) => {
            const blocks = (t.blocks ?? [])
              .filter((b: any) => b.type !== 'image')
              .map((b: any) => {
                if (b.type === 'text') {
                  const clean = DOMPurify.sanitize(b.html ?? '', {
                    ALLOWED_TAGS: [
                      'p',
                      'b',
                      'strong',
                      'i',
                      'em',
                      'ul',
                      'ol',
                      'li',
                      'h3',
                      'h4',
                      'br',
                      'span',
                      'blockquote',
                      'a',
                      'code',
                      'pre',
                    ],
                    ALLOWED_ATTR: ['class'],
                  });
                  return `<div class="answer-html">${clean}</div>`;
                }
                if (b.type === 'code') {
                  return `<pre class="code-block"><code>${esc(b.code ?? '')}</code></pre>`;
                }
                return '';
              })
              .join('');

            return `<div class="question-block">
          <div class="q-header">
            <span class="q-badge">Q${qi + 1}</span>
            <h3 class="q-title">${esc(t.title ?? 'Untitled')}</h3>
          </div>
          <div class="q-body">${blocks || '<p class="no-content">No answer provided.</p>'}</div>
        </div>`;
          })
          .join('');

        return `<div class="chapter${ci > 0 ? ' page-break' : ''}">
        <div class="chapter-head">
          <span class="ch-label">Chapter ${ci + 1}</span>
          <h2 class="ch-title">${esc(ch.title ?? 'Untitled')}</h2>
        </div>
        ${questionsHtml || '<p class="no-content">No questions in this chapter.</p>'}
      </div>`;
      })
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: "Helvetica Neue", Arial, "Liberation Sans", FreeSans, sans-serif;
    font-size: 10.5pt;
    color: #1a1a1a;
    line-height: 1.65;
    background: #ffffff;
  }

  /* ── Cover ─────────────────────────────────────────────────────── */
  .cover {
    min-height: 100vh;
    padding: 64px 56px;
    background: #f0fdf4;
    page-break-after: always;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .brand-logo {
    font-size: 11pt;
    font-weight: 800;
    color: #059669;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    margin-bottom: 40px;
  }
  .brand-bar {
    width: 52px;
    height: 4px;
    background: #059669;
    border-radius: 2px;
    margin-bottom: 32px;
  }
  .cover-title {
    font-size: 26pt;
    font-weight: 900;
    color: #111827;
    line-height: 1.2;
    margin-bottom: 20px;
    max-width: 520px;
  }
  .cover-excerpt {
    font-size: 11pt;
    color: #4b5563;
    line-height: 1.75;
    margin-bottom: 44px;
    max-width: 500px;
  }
  .cover-date {
    font-size: 9.5pt;
    color: #9ca3af;
    font-style: italic;
  }

  /* ── TOC ───────────────────────────────────────────────────────── */
  .toc {
    padding: 56px;
    page-break-after: always;
  }
  .section-heading {
    font-size: 16pt;
    font-weight: 900;
    color: #111827;
    margin-bottom: 24px;
    padding-bottom: 12px;
    border-bottom: 2px solid #d1fae5;
  }
  .toc-row {
    display: flex;
    gap: 10px;
    align-items: baseline;
    padding: 7px 0;
    border-bottom: 1px dotted #e5e7eb;
  }
  .toc-num { font-weight: 700; color: #059669; font-size: 10pt; min-width: 22px; }
  .toc-title { font-size: 10pt; color: #374151; }

  /* ── Chapter ───────────────────────────────────────────────────── */
  .chapter { padding: 48px 56px; }
  .page-break { page-break-before: always; }
  .chapter-head { margin-bottom: 28px; }
  .ch-label {
    display: inline-block;
    font-size: 8pt;
    font-weight: 800;
    color: #059669;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    margin-bottom: 6px;
  }
  .ch-title {
    font-size: 18pt;
    font-weight: 900;
    color: #111827;
    line-height: 1.25;
    padding-bottom: 14px;
    border-bottom: 2.5px solid #a7f3d0;
  }

  /* ── Question block ────────────────────────────────────────────── */
  .question-block {
    margin-bottom: 26px;
    padding-left: 14px;
    border-left: 3px solid #d1fae5;
  }
  .q-header {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    margin-bottom: 8px;
  }
  .q-badge {
    display: inline-block;
    background: #ecfdf5;
    color: #059669;
    font-size: 8pt;
    font-weight: 800;
    border-radius: 5px;
    padding: 2px 7px;
    margin-top: 3px;
    flex-shrink: 0;
    white-space: nowrap;
  }
  .q-title {
    font-size: 11pt;
    font-weight: 700;
    color: #1f2937;
    line-height: 1.4;
  }
  .q-body {
    font-size: 10pt;
    color: #374151;
    line-height: 1.7;
    padding-left: 36px;
  }
  .q-body p { margin-bottom: 6px; }
  .q-body ul, .q-body ol { padding-left: 18px; margin-bottom: 6px; }
  .q-body li { margin-bottom: 3px; }
  .q-body strong, .q-body b { font-weight: 700; color: #111827; }
  .q-body h3, .q-body h4 { font-size: 10pt; font-weight: 700; margin: 10px 0 5px; }
  .q-body blockquote {
    border-left: 3px solid #d1d5db;
    padding-left: 12px;
    color: #6b7280;
    font-style: italic;
    margin: 8px 0;
  }
  .q-body code {
    background: #f3f4f6;
    color: #7c3aed;
    font-family: "Courier New", Courier, monospace;
    font-size: 8.5pt;
    padding: 1px 5px;
    border-radius: 3px;
  }

  /* ── Code block ────────────────────────────────────────────────── */
  .code-block {
    background: #1e293b;
    color: #e2e8f0;
    font-family: "Courier New", Courier, monospace;
    font-size: 8.5pt;
    line-height: 1.55;
    padding: 14px 18px;
    border-radius: 8px;
    margin: 10px 0 10px 36px;
    white-space: pre-wrap;
    word-break: break-all;
  }

  .no-content { color: #9ca3af; font-style: italic; font-size: 9.5pt; }
</style>
</head>
<body>

<!-- Cover -->
<div class="cover">
  <div class="brand-logo">CareerPanda</div>
  <div class="brand-bar"></div>
  <h1 class="cover-title">${esc(title)}</h1>
  ${excerpt ? `<p class="cover-excerpt">${esc(excerpt)}</p>` : ''}
  <p class="cover-date">${date} &nbsp;·&nbsp; Interview Preparation Guide</p>
</div>

${tocHtml}

${chaptersHtml}

</body>
</html>`;
  }
}
