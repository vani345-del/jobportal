import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CompanyCard from './CompanyCard';
import type { DashboardCompany } from '../types';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return { ...actual, useNavigate: () => mockNavigate };
});

const baseCompany: DashboardCompany = {
    id: 7,
    name: 'Wipro Technologies',
    logoUrl: 'https://example.com/wipro.png',
    industry: 'Software & IT',
    jobCount: 22,
    jobCategories: [
        { name: 'Engineering', count: 12 },
        { name: 'Design', count: 5 },
    ],
};

function renderCard(overrides: Partial<DashboardCompany> = {}) {
    return render(
        <MemoryRouter>
            <CompanyCard {...baseCompany} {...overrides} />
        </MemoryRouter>,
    );
}

describe('CompanyCard', () => {
    beforeEach(() => mockNavigate.mockClear());

    it('renders company name', () => {
        renderCard();
        expect(screen.getByText('Wipro Technologies')).toBeInTheDocument();
    });

    it('renders company logo when provided', () => {
        renderCard();
        const img = screen.getByAltText('Wipro Technologies');
        expect(img).toHaveAttribute('src', 'https://example.com/wipro.png');
    });

    it('renders company initial when no logo', () => {
        renderCard({ logoUrl: undefined });
        expect(screen.getByText('W')).toBeInTheDocument();
    });

    it('renders industry tag', () => {
        renderCard();
        expect(screen.getByText('Software & IT')).toBeInTheDocument();
    });

    it('renders "Actively Hiring" badge', () => {
        renderCard();
        expect(screen.getByText('Actively Hiring ⚡')).toBeInTheDocument();
    });

    it('renders open positions count', () => {
        renderCard();
        expect(screen.getByText('22 Open Positions')).toBeInTheDocument();
    });

    it('uses singular "Position" for count of 1', () => {
        renderCard({ jobCount: 1 });
        expect(screen.getByText('1 Open Position')).toBeInTheDocument();
    });

    it('renders job categories with counts', () => {
        renderCard();
        expect(screen.getByText('Engineering (12)')).toBeInTheDocument();
        expect(screen.getByText('Design (5)')).toBeInTheDocument();
    });

    it('renders "View Openings" button', () => {
        renderCard();
        expect(screen.getByRole('button', { name: /view openings/i })).toBeInTheDocument();
    });

    it('navigates to /companies/{id} on "View Openings" click', async () => {
        renderCard();
        const btn = screen.getByRole('button', { name: /view openings/i });
        await userEvent.click(btn);
        expect(mockNavigate).toHaveBeenCalledWith('/companies/7');
    });

    it('hides industry when not provided', () => {
        renderCard({ industry: undefined });
        expect(screen.queryByText('Software & IT')).not.toBeInTheDocument();
    });

    it('hides open positions when jobCount not provided', () => {
        renderCard({ jobCount: undefined });
        expect(screen.queryByText(/Open Position/)).not.toBeInTheDocument();
    });

    it('hides job categories when empty', () => {
        renderCard({ jobCategories: [] });
        expect(screen.queryByText('Engineering (12)')).not.toBeInTheDocument();
    });

    it('hides job categories when not provided', () => {
        renderCard({ jobCategories: undefined });
        expect(screen.queryByText('Engineering (12)')).not.toBeInTheDocument();
    });
});
