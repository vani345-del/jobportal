import { useMemo } from 'react';
import { useDashboardApi } from './useDashboardApi';
import type { UseDashboardApiResult } from './useDashboardApi';
import type { DashboardArticle } from '../types';

// Matches the actual Post shape from /api/resources/articles
interface PostTerm {
    term: { name: string; slug: string; taxonomy?: { code: string } };
}

interface PostAuthor {
    first_name: string;
    last_name: string;
}

interface ArticleApiItem {
    id: number;
    title: string;
    slug: string;
    thumbnailUrl?: string | null;
    publishedAt?: string | null;
    postTerms?: PostTerm[];
    author?: PostAuthor;
    readTimeMinutes?: number | null;
}

interface ArticlesApiResponse {
    success: boolean;
    data: ArticleApiItem[];
    total?: number;
}

function extractCategory(postTerms?: PostTerm[]): string | undefined {
    if (!postTerms?.length) return undefined;
    const cat = postTerms.find(
        (pt) => pt.term?.taxonomy?.code === 'category',
    );
    return cat?.term?.name || postTerms[0]?.term?.name || undefined;
}

function extractAuthorName(author?: PostAuthor): string | undefined {
    if (!author) return undefined;
    return [author.first_name, author.last_name].filter(Boolean).join(' ') || undefined;
}

export function transformArticles(response: ArticlesApiResponse): DashboardArticle[] {
    const articles = response?.data ?? [];
    return articles.map((article) => ({
        slug: article.slug,
        title: article.title,
        coverImage: article.thumbnailUrl || undefined,
        category: extractCategory(article.postTerms),
        authorName: extractAuthorName(article.author),
        publishedDate: article.publishedAt || undefined,
    }));
}

export function useArticles(categorySlug?: string): UseDashboardApiResult<DashboardArticle[]> {
    const params = useMemo(() => {
        const p: Record<string, string | number> = { limit: 6 };
        if (categorySlug) {
            p.tag = categorySlug;
        }
        return p;
    }, [categorySlug]);

    return useDashboardApi<DashboardArticle[]>({
        url: '/api/resources/articles',
        params,
        transform: transformArticles,
    });
}
