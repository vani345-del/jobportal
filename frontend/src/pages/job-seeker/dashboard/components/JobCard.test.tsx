import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import JobCard from './JobCard';
import type { DashboardJob } from '../types';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return { ...actual, useNavigate: () => mockNavigate };
});

const baseJob: DashboardJob = {
    id: 42,
    title: 'Senior Frontend Engineer',
    company: 'Acme Corp',
    companyLogo: 'https://example.com/logo.png',
    location: 'San Francisco, CA',
    employmentType: 'Full-Time',
    workMode: 'Remote',
    experienceRequired: '3-5 years',
    salaryMin: 80000,
    salaryMax: 120000,
    applicantCount: 15,
    rating: 4.2,
};

function renderCard(overrides: Partial<DashboardJob> = {}) {
    return render(
        <MemoryRouter>
            <JobCard {...baseJob} {...overrides} />
        </MemoryRouter>,
    );
}

describe('JobCard', () => {
    beforeEach(() => mockNavigate.mockClear());

    it('renders job title and company name', () => {
        renderCard();
        expect(screen.getByText('Senior Frontend Engineer')).toBeInTheDocument();
        expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    });

    it('renders company logo when provided', () => {
        renderCard();
        const img = screen.getByAltText('Acme Corp');
        expect(img).toHaveAttribute('src', 'https://example.com/logo.png');
    });

    it('renders company initial when no logo', () => {
        renderCard({ companyLogo: undefined });
        expect(screen.getByText('A')).toBeInTheDocument();
    });

    it('renders rating with star', () => {
        renderCard();
        expect(screen.getByText('4.2')).toBeInTheDocument();
    });

    it('renders employment type and work mode badges', () => {
        renderCard();
        expect(screen.getByText('Full-Time')).toBeInTheDocument();
        expect(screen.getByText('Remote')).toBeInTheDocument();
    });

    it('renders location', () => {
        renderCard();
        expect(screen.getByText('San Francisco, CA')).toBeInTheDocument();
    });

    it('renders experience required', () => {
        renderCard();
        expect(screen.getByText('3-5 years')).toBeInTheDocument();
    });

    it('formats salary range as currency', () => {
        renderCard();
        expect(screen.getByText('$80K - $120K')).toBeInTheDocument();
    });

    it('formats salary with only min', () => {
        renderCard({ salaryMin: 90000, salaryMax: undefined });
        expect(screen.getByText('$90K+')).toBeInTheDocument();
    });

    it('formats salary with only max', () => {
        renderCard({ salaryMin: undefined, salaryMax: 150000 });
        expect(screen.getByText('Up to $150K')).toBeInTheDocument();
    });

    it('hides salary when neither min nor max provided', () => {
        renderCard({ salaryMin: undefined, salaryMax: undefined });
        expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
    });

    it('renders applicant count', () => {
        renderCard();
        expect(screen.getByText('15 applicants')).toBeInTheDocument();
    });

    it('uses singular "applicant" for count of 1', () => {
        renderCard({ applicantCount: 1 });
        expect(screen.getByText('1 applicant')).toBeInTheDocument();
    });

    it('navigates to /jobs/{id} on click', async () => {
        renderCard();
        const card = screen.getByRole('button');
        await userEvent.click(card);
        expect(mockNavigate).toHaveBeenCalledWith('/jobs/42');
    });

    it('navigates on Enter key press', async () => {
        renderCard();
        const card = screen.getByRole('button');
        card.focus();
        await userEvent.keyboard('{Enter}');
        expect(mockNavigate).toHaveBeenCalledWith('/jobs/42');
    });

    it('hides optional fields when not provided', () => {
        renderCard({
            location: undefined,
            employmentType: undefined,
            workMode: undefined,
            experienceRequired: undefined,
            applicantCount: undefined,
            rating: undefined,
        });
        expect(screen.getByText('Senior Frontend Engineer')).toBeInTheDocument();
        expect(screen.getByText('Acme Corp')).toBeInTheDocument();
        // Optional fields should not be present
        expect(screen.queryByText('San Francisco, CA')).not.toBeInTheDocument();
        expect(screen.queryByText('Full-Time')).not.toBeInTheDocument();
        expect(screen.queryByText('Remote')).not.toBeInTheDocument();
        expect(screen.queryByText(/applicant/)).not.toBeInTheDocument();
    });
});
