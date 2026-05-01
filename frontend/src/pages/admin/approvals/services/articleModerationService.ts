import axios from 'axios';
import { API_ENDPOINTS, getApiUrl } from '../../../../config/api';
import type { Post } from '../../../resources/services/resourceService';

export interface ArticleReviewQueueParams {
  page?: number;
  limit?: number;
  reviewStatus?: 'all' | 'in_review' | 'approved' | 'rejected';
  search?: string;
}

export interface ArticleReviewQueueResponse {
  success: boolean;
  data: Post[];
  total: number;
}

function mapReviewStatusToPostStatus(value?: string): string | undefined {
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized || normalized === 'all') return undefined;
  if (normalized === 'in_review') return 'pending';
  if (normalized === 'approved') return 'published';
  if (normalized === 'rejected') return 'draft';
  return normalized;
}

export async function fetchArticleReviewQueue(
  token: string,
  params: ArticleReviewQueueParams,
): Promise<ArticleReviewQueueResponse> {
  const { reviewStatus, ...rest } = params;
  const status = mapReviewStatusToPostStatus(reviewStatus);
  const requestParams = {
    ...rest,
    ...(status ? { status } : {}),
  };

  const { data } = await axios.get<ArticleReviewQueueResponse>(
    getApiUrl(API_ENDPOINTS.admin.articleReviewQueue),
    {
      params: requestParams,
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  return data;
}

export async function fetchArticleReviewById(token: string, id: number): Promise<Post> {
  const { data } = await axios.get<{ success: boolean; data: Post }>(
    getApiUrl(API_ENDPOINTS.admin.articleReviewDetail.replace(':id', String(id))),
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  return data.data;
}

export async function approveArticleReview(token: string, id: number): Promise<Post> {
  const { data } = await axios.patch<{ success: boolean; data: Post }>(
    getApiUrl(API_ENDPOINTS.admin.articleReviewApprove.replace(':id', String(id))),
    {},
    { headers: { Authorization: `Bearer ${token}` } },
  );

  return data.data;
}

export async function rejectArticleReview(
  token: string,
  id: number,
  notes?: string,
): Promise<Post> {
  const { data } = await axios.patch<{ success: boolean; data: Post }>(
    getApiUrl(API_ENDPOINTS.admin.articleReviewReject.replace(':id', String(id))),
    { notes },
    { headers: { Authorization: `Bearer ${token}` } },
  );

  return data.data;
}
