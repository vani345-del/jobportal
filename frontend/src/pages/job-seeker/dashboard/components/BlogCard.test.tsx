import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import BlogCard from './BlogCard';
import type { DashboardArticle } from '../types';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return { ...actual, useNavigate: () => mockNavigate };
});

const baseArticle: DashboardArticle = {
    slug: 'how-to-ace-interviews',
    title: 'How to Ace Your Next Interview',
    coverImage: 'https://example.com/cover.jpg',
    category: 'Career',
    authorName: 'Jane Doe',
    publishedDate: '2025-01-15T00:00:00.000Z',
};

function renderCard(overrides: Partial<DashboardArticle> = {}) {
    return render(
        <MemoryRouter>
            <BlogCard {...baseArticle} {...overrides} />
        </MemoryRouter>,
    );
}

describe('BlogCard', () => {
    beforeEach(() => mockNavigate.mockClear());

    it('renders title, category, and author name', () => {
        renderCard();
        expect(screen.getByText('How to Ace Your Next Interview')).toBeInTheDocument();
        expect(screen.getByText('Career')).toBeInTheDocument();
        expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    });

    it('renders cover image with alt text', () => {
        renderCard();
        const img = screen.getByAltText('How to Ace Your Next Interview');
        expect(img).toHaveAttribute('src', 'https://example.com/cover.jpg');
    });

    it('renders gray placeholder when no cover image', () => {
        const { container } = renderCard({ coverImage: undefined });
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
        const placeholder = container.querySelector('.bg-gray-200');
        expect(placeholder).toBeInTheDocument();
    });

    it('formats published date nicely', () => {
        renderCard();
        expect(screen.getByText('Jan 15, 2025')).toBeInTheDocument();
    });

    it('hides date when publishedDate is not provided', () => {
        renderCard({ publishedDate: undefined });
        expect(screen.queryByRole('time')).not.toBeInTheDocument();
    });

    it('hides category badge when category is not provided', () => {
        renderCard({ category: undefined });
        expect(screen.queryByText('Career')).not.toBeInTheDocument();
    });

    it('hides author when authorName is not provided', () => {
        renderCard({ authorName: undefined });
        expect(screen.queryByText('Jane Doe')).not.toBeInTheDocument();
    });

    it('navigates to /resources/articles/{slug} on click', async () => {
        renderCard();
        const card = screen.getByRole('button');
        await userEvent.click(card);
        expect(mockNavigate).toHaveBeenCalledWith('/resources/articles/how-to-ace-interviews');
    });

    it('navigates on Enter key press', async () => {
        renderCard();
        const card = screen.getByRole('button');
        card.focus();
        await userEvent.keyboard('{Enter}');
        expect(mockNavigate).toHaveBeenCalledWith('/resources/articles/how-to-ace-interviews');
    });

    it('navigates on Space key press', async () => {
        renderCard();
        const card = screen.getByRole('button');
        card.focus();
        await userEvent.keyboard(' ');
        expect(mockNavigate).toHaveBeenCalledWith('/resources/articles/how-to-ace-interviews');
    });

    it('handles invalid date string gracefully', () => {
        renderCard({ publishedDate: 'not-a-date' });
        expect(screen.queryByRole('time')).not.toBeInTheDocument();
    });
});
