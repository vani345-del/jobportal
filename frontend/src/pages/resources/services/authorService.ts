import axios from 'axios';
import type { Post, PostQueryParams, PaginatedResponse, ListItem } from './resourceService';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_BASE = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

// ── Author Post CRUD ────────────────────────────────────────────────────────

export async function fetchAuthorPosts(params: PostQueryParams, token: string): Promise<PaginatedResponse<Post>> {
  const { data } = await axios.get(`${API_BASE}/author/resources/posts`, {
    params,
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

export interface CreatePostPayload {
  title: string;
  slug?: string;
  excerpt?: string;
  contentHtml?: string;
  contentJson?: Record<string, any>;
  thumbnailUrl?: string;
  postType: 'article' | 'ranking' | 'interview';
  status?: 'draft' | 'published' | 'archived';
  enableComments?: boolean;
  subscriptionPlan?: 'free' | 'basic' | 'pro';
  year?: number;
  readTimeMinutes?: number;
  tagSlugs?: string[];
  categorySlugs?: string[];
  pdfUrl?: string;
  pdfLabel?: string;
}

export async function fetchAuthorPostById(id: number, token: string): Promise<Post> {
  const { data } = await axios.get(`${API_BASE}/author/resources/posts/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as Post;
}

export async function createPost(payload: CreatePostPayload, token: string): Promise<Post> {
  const { data } = await axios.post(`${API_BASE}/author/resources/posts`, payload, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as Post;
}

export async function updatePost(id: number, payload: Partial<CreatePostPayload>, token: string): Promise<Post> {
  const { data } = await axios.put(`${API_BASE}/author/resources/posts/${id}`, payload, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as Post;
}

export async function deletePost(id: number, token: string): Promise<void> {
  await axios.delete(`${API_BASE}/author/resources/posts/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// ── Rankings ──────────────────────────────────────────────────────────────

export interface CreateRankingPayload {
  title: string;
  slug?: string;
  excerpt?: string;
  contentHtml?: string;
  thumbnailUrl?: string;
  listYear?: number;
  scope?: string;
  status?: 'draft' | 'published' | 'archived';
  enableComments?: boolean;
  subscriptionPlan?: 'free' | 'basic' | 'pro';
  tagSlugs?: string[];
  categorySlugs?: string[];
  pdfUrl?: string;
  pdfLabel?: string;
}

export interface RankingItemPayload {
  postId: number;
  position: number;
  companyId?: number;
  label?: string;
  subtitle?: string;
  url?: string;
  snapshot?: Record<string, any>;
}

export async function fetchAuthorRankingById(id: number, token: string): Promise<{ post: Post; items: ListItem[] }> {
  const { data } = await axios.get(`${API_BASE}/author/resources/rankings/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as { post: Post; items: ListItem[] };
}

export async function createRanking(payload: CreateRankingPayload, token: string): Promise<Post> {
  const { data } = await axios.post(`${API_BASE}/author/resources/rankings`, payload, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as Post;
}

export async function updateRanking(id: number, payload: Partial<CreateRankingPayload>, token: string): Promise<Post> {
  const { data } = await axios.put(`${API_BASE}/author/resources/rankings/${id}`, payload, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as Post;
}

export async function upsertRankingItems(postId: number, items: RankingItemPayload[], token: string): Promise<ListItem[]> {
  const { data } = await axios.post(
    `${API_BASE}/author/resources/rankings/${postId}/items`,
    { items },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data.data as ListItem[];
}

// ── Interviews ─────────────────────────────────────────────────────────────

export async function fetchAuthorInterviews(params: PostQueryParams, token: string): Promise<PaginatedResponse<Post>> {
  const { data } = await axios.get(`${API_BASE}/author/resources/interviews`, {
    params,
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

export async function deleteInterview(id: number, token: string): Promise<void> {
  await axios.delete(`${API_BASE}/author/resources/interviews/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function createInterview(payload: CreatePostPayload, token: string): Promise<Post> {
  const { data } = await axios.post(`${API_BASE}/author/resources/interviews`, payload, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as Post;
}

export async function updateInterview(id: number, payload: Partial<CreatePostPayload>, token: string): Promise<Post> {
  const { data } = await axios.put(`${API_BASE}/author/resources/interviews/${id}`, payload, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as Post;
}

// ── Author Dashboard ───────────────────────────────────────────────────────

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

export async function fetchAuthorDashboard(token: string): Promise<AuthorMetrics> {
  const { data } = await axios.get(`${API_BASE}/author/resources/dashboard`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as AuthorMetrics;
}

// ── Post View Stats ─────────────────────────────────────────────────────────

export interface PostViewStat {
  id: number;
  title: string;
  postType: string;
  viewCount: number;
  slug: string;
  status: string;
  createdOn?: string;
  updatedOn?: string;
  publishedAt?: string | null;
}

export async function fetchAuthorPostViews(token: string, days?: number): Promise<PostViewStat[]> {
  const { data } = await axios.get(`${API_BASE}/author/resources/dashboard/post-views`, {
    params: days && days > 0 ? { days } : undefined,
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as PostViewStat[];
}
