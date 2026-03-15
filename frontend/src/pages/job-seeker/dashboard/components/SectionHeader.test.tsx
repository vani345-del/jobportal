import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import SectionHeader from './SectionHeader';

const renderHeader = (props: Parameters<typeof SectionHeader>[0]) =>
    render(
        <BrowserRouter>
            <SectionHeader {...props} />
        </BrowserRouter>
    );

describe('SectionHeader', () => {
    it('renders the title', () => {
        renderHeader({ title: 'Recent Jobs' });
        expect(screen.getByText('Recent Jobs')).toBeInTheDocument();
    });

    it('renders panda emoji when title starts with "Panda"', () => {
        renderHeader({ title: "Panda's Premier Picks" });
        expect(screen.getByText('🐼')).toBeInTheDocument();
        expect(screen.getByText("Panda's Premier Picks")).toBeInTheDocument();
    });

    it('does not render panda emoji for non-Panda titles', () => {
        renderHeader({ title: 'Trending Blogs' });
        expect(screen.queryByText('🐼')).not.toBeInTheDocument();
    });

    it('renders "View All" link when viewAllHref is provided', () => {
        renderHeader({ title: 'Jobs', viewAllHref: '/jobs' });
        const link = screen.getByText('View All').closest('a');
        expect(link).toHaveAttribute('href', '/jobs');
    });

    it('renders "View All" button when onViewAll is provided', async () => {
        const onViewAll = vi.fn();
        renderHeader({ title: 'Jobs', onViewAll });
        const button = screen.getByRole('button', { name: /view all/i });
        await userEvent.setup().click(button);
        expect(onViewAll).toHaveBeenCalledOnce();
    });

    it('prefers viewAllHref over onViewAll when both provided', () => {
        const onViewAll = vi.fn();
        renderHeader({ title: 'Jobs', viewAllHref: '/jobs', onViewAll });
        expect(screen.getByText('View All').closest('a')).toHaveAttribute('href', '/jobs');
        expect(screen.queryByRole('button', { name: /view all/i })).not.toBeInTheDocument();
    });

    it('does not render "View All" when neither prop is provided', () => {
        renderHeader({ title: 'Jobs' });
        expect(screen.queryByText('View All')).not.toBeInTheDocument();
    });
});
