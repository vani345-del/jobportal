import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_BASE = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

// ── Types ──────────────────────────────────────────────────────────────────

export type PostSubscriptionPlan = 'free' | 'basic' | 'pro';
export type ViewerSubscriptionPlan = 'guest' | PostSubscriptionPlan;
export type ArticleAccessMode = 'full' | 'preview' | 'locked';

export interface PostTerm {
  termId: number;
  postId: number;
  term: { id: number; name: string; slug: string; taxonomy?: { code: string } };
}

export interface PostAuthor {
  id: number;
  first_name: string;
  last_name: string;
  avatar: string | null;
  current_position: string | null;
  current_company: string | null;
}

export interface Post {
  id: number;
  authorId: number;
  title: string;
  slug: string;
  excerpt: string | null;
  contentHtml: string | null;
  thumbnailUrl: string | null;
  subscriptionPlan?: PostSubscriptionPlan | null;
  postType: 'article' | 'ranking' | 'interview';
  status: 'draft' | 'published' | 'archived';
  reviewStatus?: 'none' | 'in_review' | 'approved' | 'rejected';
  isApproved?: boolean;
  reviewSubmittedAt?: string | null;
  reviewedById?: number | null;
  reviewedAt?: string | null;
  reviewNotes?: string | null;
  enableComments: boolean;
  year: number | null;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  readTimeMinutes: number | null;
  publishedAt: string | null;
  createdOn: string;
  updatedOn: string;
  postTerms: PostTerm[];
  author: PostAuthor;
  listPosts?: Array<{ listYear: number | null; scope: string | null }>;
}

export interface ListItem {
  id: number;
  position: number;
  companyId: number | null;
  label: string | null;
  subtitle: string | null;
  url: string | null;
  snapshot: Record<string, any> | null;
  metrics: Record<string, any> | null;
  companyData?: {
    logo_url?: string | null;
    about_company?: string | null;
    company_size?: number | null;
    website?: string | null;
    career_page?: string | null;
    image_urls?: string[] | null;
    company_type?: string | null;
    company_name?: string | null;
  } | null;
}

export interface RankingDetail {
  post: Post;
  items: ListItem[];
  access: ArticleAccessState;
  userSubscription: ViewerSubscriptionPlan | null;
  liked?: boolean;
  following?: boolean;
  followersCount?: number;
}

export interface Comment {
  id: number;
  userId: number;
  postId: number;
  parentId: number | null;
  content: string;
  createdOn: string;
  user: { id: number; first_name: string; last_name: string; avatar: string | null };
}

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

export interface ArticleDetailResponse {
  post: Post;
  access: ArticleAccessState;
  userSubscription: ViewerSubscriptionPlan | null;
  liked: boolean;
  following: boolean;
  comments: Comment[];
  followersCount: number;
}

export interface PostQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  tag?: string;
  sortBy?: 'trending' | 'latest';
  postType?: 'article' | 'ranking' | 'interview';
  status?: 'draft' | 'published' | 'archived';
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  total: number;
}

// ── Public API ─────────────────────────────────────────────────────────────

export async function fetchPublicArticles(params: PostQueryParams = {}, token?: string): Promise<PaginatedResponse<Post>> {
  const { data } = await axios.get(`${API_BASE}/resources/articles`, {
    params,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return data;
}

export async function fetchArticleBySlug(slug: string, token?: string) {
  const { data } = await axios.get(`${API_BASE}/resources/articles/${slug}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return data.data as ArticleDetailResponse;
}

export async function fetchPublicRankings(params: PostQueryParams = {}): Promise<PaginatedResponse<Post>> {
  const { data } = await axios.get(`${API_BASE}/resources/rankings`, { params });
  return data;
}

export async function fetchRankingBySlug(slug: string, token?: string): Promise<RankingDetail> {
  const { data } = await axios.get(`${API_BASE}/resources/rankings/${slug}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return data.data as RankingDetail;
}

export async function fetchPublicInterviews(params: PostQueryParams = {}): Promise<PaginatedResponse<Post>> {
  const { data } = await axios.get(`${API_BASE}/resources/interviews`, { params });
  return data;
}

export interface InterviewDetailResponse {
  post: Post;
  access: ArticleAccessState;
  userSubscription: ViewerSubscriptionPlan | null;
  comments: Comment[];
  liked: boolean;
  following: boolean;
  followersCount: number;
}

export async function fetchInterviewBySlug(slug: string, token?: string): Promise<InterviewDetailResponse> {
  const { data } = await axios.get(`${API_BASE}/resources/interviews/${slug}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return data.data as InterviewDetailResponse;
}

export async function downloadInterviewPdf(slug: string): Promise<void> {
  const response = await axios.get(`${API_BASE}/resources/interviews/${slug}/pdf`, {
    responseType: 'blob',
  });
  const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Like / Comment / Follow ────────────────────────────────────────────────

/**
 * Generic like toggle — resolves the correct endpoint from the postType stored
 * on the post, or falls back to a shared endpoint if the backend supports it.
 * Call signature: toggleLike(postId, token, postType?)
 */
export async function toggleLike(postId: number, token: string, postType: 'article' | 'ranking' | 'interview' = 'article') {
  const endpoint = postType === 'ranking' ? 'rankings' : postType === 'interview' ? 'interviews' : 'articles';
  const { data } = await axios.post(
    `${API_BASE}/resources/${endpoint}/${postId}/like`,
    {},
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data.data as { liked: boolean; likeCount: number };
}

export async function addComment(postId: number, content: string, token: string, postType: 'article' | 'interview' = 'article', parentId?: number) {
  const endpoint = postType === 'interview' ? 'interviews' : 'articles';
  const { data } = await axios.post(
    `${API_BASE}/resources/${endpoint}/${postId}/comment`,
    { content, ...(parentId !== undefined ? { parentId } : {}) },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data.data as Comment;
}

export async function editComment(postId: number, commentId: number, content: string, token: string, postType: 'article' | 'interview' = 'article') {
  const endpoint = postType === 'interview' ? 'interviews' : 'articles';
  const { data } = await axios.patch(
    `${API_BASE}/resources/${endpoint}/${postId}/comment/${commentId}`,
    { content },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data.data as Comment;
}

export async function deleteComment(postId: number, commentId: number, token: string, postType: 'article' | 'interview' = 'article') {
  const endpoint = postType === 'interview' ? 'interviews' : 'articles';
  const { data } = await axios.delete(
    `${API_BASE}/resources/${endpoint}/${postId}/comment/${commentId}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data;
}

export async function followAuthor(authorId: number, token: string) {
  const { data } = await axios.post(
    `${API_BASE}/resources/authors/${authorId}/follow`,
    {},
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data.data as { following: boolean; followersCount: number };
}

export interface PublicAuthorProfile {
  id: number;
  firstName: string;
  lastName: string;
  avatar: string | null;
  title: string | null;
  websiteUrl: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  followersCount: number;
  followingCount: number;
  articlesCount: number;
  posts: Post[];
  following: boolean;
}

export async function fetchPublicAuthorProfile(authorId: number, token?: string): Promise<PublicAuthorProfile> {
  const { data } = await axios.get(`${API_BASE}/resources/authors/${authorId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return data.data as PublicAuthorProfile;
}

// ── Public Terms (categories + tags) ──────────────────────────────────────

export async function fetchPublicTerms(postType?: string): Promise<{ id: number; name: string; slug: string; taxonomyCode: string }[]> {
  const { data } = await axios.get(`${API_BASE}/resources/articles/terms`, {
    params: postType ? { postType } : undefined,
  });
  return data.data as { id: number; name: string; slug: string; taxonomyCode: string }[];
}
