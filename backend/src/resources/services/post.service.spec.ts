import { NotFoundException } from '@nestjs/common';
import { User } from '../../users/entities/user.entity';
import { Post } from '../entities/post.entity';
import { PostService } from './post.service';

describe('PostService article access', () => {
  let service: PostService;
  let postRepo: { findOne: jest.Mock };
  const stripHtml = (value = '') =>
    value
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const createPost = (overrides: Partial<Post> = {}): Post =>
    Object.assign(
      new Post(),
      {
        id: 11,
        authorId: 7,
        title: 'Subscription article',
        slug: 'subscription-article',
        excerpt: 'An article about access control.',
        thumbnailUrl: 'https://example.com/thumb.png',
        contentHtml:
          '<p>alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu.</p><p>nu xi omicron pi rho sigma tau upsilon phi chi psi omega.</p>',
        contentJson: { rich: true },
        postType: 'article',
        status: 'published',
        reviewStatus: 'approved',
        isApproved: true,
        enableComments: true,
        subscriptionPlan: 'free',
        postTerms: [],
        createdOn: new Date('2025-01-01T00:00:00.000Z'),
        updatedOn: new Date('2025-01-01T00:00:00.000Z'),
      },
      overrides,
    );

  const createViewer = ({
    id = 99,
    roleName,
    subscriptionName,
    endDate = '2099-01-01T00:00:00.000Z',
  }: {
    id?: number;
    roleName?: string;
    subscriptionName?: string;
    endDate?: string;
  } = {}): User =>
    Object.assign(new User(), {
      id,
      role: roleName ? { name: roleName } : undefined,
      subscriptions: subscriptionName
        ? [
            {
              status: 'active',
              start_date: new Date('2024-01-01T00:00:00.000Z'),
              end_date: new Date(endDate),
              subscription: { name: subscriptionName },
            },
          ]
        : [],
    });

  beforeEach(() => {
    postRepo = {
      findOne: jest.fn(),
    };

    service = new PostService(
      postRepo as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
  });

  it('returns full content for free articles to guests', async () => {
    const post = createPost({ subscriptionPlan: 'free' });
    postRepo.findOne.mockResolvedValue(post);

    const result = await service.getArticleBySlugForViewer(post.slug);

    expect(result.access).toMatchObject({
      articlePlan: 'free',
      viewerPlan: 'guest',
      granted: true,
      mode: 'full',
      upgradeTarget: null,
    });
    expect(result.post.contentHtml).toBe(post.contentHtml);
    expect(result.post.contentJson).toEqual(post.contentJson);
  });

  it('returns a redacted preview for basic articles when the viewer lacks a plan', async () => {
    const post = createPost({
      subscriptionPlan: 'basic',
      contentHtml:
        '<p>one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen.</p><p>seventeen eighteen nineteen twenty twentyone twentytwo twentythree twentyfour twentyfive twentysix twentyseven twentyeight.</p>',
      contentJson: { secret: true },
    });
    postRepo.findOne.mockResolvedValue(post);

    const result = await service.getArticleBySlugForViewer(post.slug);

    expect(result.access).toMatchObject({
      articlePlan: 'basic',
      viewerPlan: 'guest',
      granted: false,
      mode: 'preview',
      upgradeTarget: 'basic',
    });
    expect(result.post.contentJson).toBeNull();
    expect(result.post.contentHtml).not.toBeNull();
    expect(result.post.contentHtml).not.toBe(post.contentHtml);
    expect(result.post.contentHtml!.length).toBeLessThan(
      post.contentHtml!.length,
    );
  });

  it('caps the preview length for long basic articles', async () => {
    const longParagraph = Array.from(
      { length: 120 },
      (_, index) => `word${index}`,
    ).join(' ');
    const post = createPost({
      subscriptionPlan: 'basic',
      contentHtml: `<p>${longParagraph}</p><p>${longParagraph}</p>`,
      contentJson: { secret: true },
    });
    postRepo.findOne.mockResolvedValue(post);

    const result = await service.getArticleBySlugForViewer(post.slug);
    const previewText = stripHtml(result.post.contentHtml ?? '');

    expect(result.access.mode).toBe('preview');
    expect(previewText.length).toBeGreaterThan(0);
    expect(previewText.length).toBeLessThanOrEqual(220);
  });

  it('locks pro articles for basic members and returns preview-only content', async () => {
    const post = createPost({
      subscriptionPlan: 'pro',
      contentJson: { secret: true },
    });
    postRepo.findOne.mockResolvedValue(post);

    const result = await service.getArticleBySlugForViewer(
      post.slug,
      createViewer({ subscriptionName: 'basic' }),
    );

    expect(result.access).toMatchObject({
      articlePlan: 'pro',
      viewerPlan: 'basic',
      granted: false,
      mode: 'locked',
      upgradeTarget: 'pro',
    });
    expect(result.post.contentJson).toBeNull();
    expect(result.post.contentHtml).not.toBeNull();
    expect(result.post.contentHtml).not.toBe(post.contentHtml);
    expect(result.post.contentHtml!.length).toBeLessThan(
      post.contentHtml!.length,
    );
  });

  it('maps premium subscriptions to pro access for pro articles', async () => {
    const post = createPost({ subscriptionPlan: 'pro' });
    postRepo.findOne.mockResolvedValue(post);

    const result = await service.getArticleBySlugForViewer(
      post.slug,
      createViewer({ subscriptionName: 'premium' }),
    );

    expect(result.access).toMatchObject({
      articlePlan: 'pro',
      viewerPlan: 'pro',
      granted: true,
      mode: 'full',
    });
    expect(result.post.contentHtml).toBe(post.contentHtml);
  });

  it('allows authors to bypass the article plan gate', async () => {
    const post = createPost({ subscriptionPlan: 'pro', authorId: 44 });
    postRepo.findOne.mockResolvedValue(post);

    const result = await service.getArticleBySlugForViewer(
      post.slug,
      createViewer({ id: 44 }),
    );

    expect(result.access).toMatchObject({
      granted: true,
      mode: 'full',
      isAuthor: true,
      isAdmin: false,
    });
    expect(result.post.contentHtml).toBe(post.contentHtml);
  });

  it('allows admins to bypass the article plan gate', async () => {
    const post = createPost({ subscriptionPlan: 'pro' });
    postRepo.findOne.mockResolvedValue(post);

    const result = await service.getArticleBySlugForViewer(
      post.slug,
      createViewer({ roleName: 'super admin' }),
    );

    expect(result.access).toMatchObject({
      granted: true,
      mode: 'full',
      isAuthor: false,
      isAdmin: true,
    });
    expect(result.post.contentHtml).toBe(post.contentHtml);
  });

  it('rejects unpublished articles on the public detail path', async () => {
    postRepo.findOne.mockResolvedValue(createPost({ status: 'draft' }));

    await expect(
      service.getArticleBySlugForViewer('subscription-article'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
