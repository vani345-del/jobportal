import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import CareerDocCard from './CareerDocCard';
import type { DashboardCareerDoc } from '../types';

const baseResume: DashboardCareerDoc = {
    id: 1,
    name: 'DIYA AGARWAL_SDE',
    type: 'resume',
    updatedAt: new Date().toISOString(),
    isDefault: true,
    atsScore: 85,
};

const baseCoverLetter: DashboardCareerDoc = {
    id: 2,
    name: 'My Cover Letter',
    type: 'cover-letter',
    updatedAt: '2025-01-10T00:00:00.000Z',
    isDefault: false,
};

function renderCard(overrides: Partial<DashboardCareerDoc> = {}) {
    return render(<CareerDocCard {...baseResume} {...overrides} />);
}

describe('CareerDocCard', () => {
    it('renders document name', () => {
        renderCard();
        expect(screen.getByText('DIYA AGARWAL_SDE')).toBeInTheDocument();
    });

    it('renders data-testid attribute', () => {
        renderCard();
        expect(screen.getByTestId('career-doc-card')).toBeInTheDocument();
    });

    it('renders "Resume" type label in preview placeholder for resumes', () => {
        renderCard();
        expect(screen.getByText('[Resume Preview]')).toBeInTheDocument();
    });

    it('renders "Cover Letter" type label in preview placeholder for cover letters', () => {
        renderCard({ type: 'cover-letter', atsScore: undefined });
        expect(screen.getByText('[Cover Letter Preview]')).toBeInTheDocument();
    });

    it('renders ATS score badge when atsScore is present', () => {
        renderCard({ atsScore: 85 });
        expect(screen.getByText('Resume Score: 85%')).toBeInTheDocument();
    });

    it('does not render ATS score badge when atsScore is absent', () => {
        renderCard({ atsScore: undefined });
        expect(screen.queryByText(/Resume Score/)).not.toBeInTheDocument();
    });

    it('renders type label badge when atsScore is absent', () => {
        renderCard({ type: 'cover-letter', atsScore: undefined });
        expect(screen.getByText('Cover Letter')).toBeInTheDocument();
    });

    it('renders "Default" tag when isDefault is true', () => {
        renderCard({ isDefault: true });
        expect(screen.getByText('Default')).toBeInTheDocument();
    });

    it('does not render "Default" tag when isDefault is false', () => {
        renderCard({ isDefault: false });
        expect(screen.queryByText('Default')).not.toBeInTheDocument();
    });

    it('does not render "Default" tag when isDefault is undefined', () => {
        renderCard({ isDefault: undefined });
        expect(screen.queryByText('Default')).not.toBeInTheDocument();
    });

    it('renders formatted updated date', () => {
        renderCard({ updatedAt: new Date().toISOString() });
        expect(screen.getByText(/Edited/)).toBeInTheDocument();
    });

    it('hides date when updatedAt is not provided', () => {
        renderCard({ updatedAt: undefined });
        expect(screen.queryByText(/Edited/)).not.toBeInTheDocument();
    });

    it('handles invalid date string gracefully', () => {
        renderCard({ updatedAt: 'not-a-date' });
        expect(screen.queryByText(/Edited/)).not.toBeInTheDocument();
    });

    it('renders cover letter card correctly', () => {
        render(<CareerDocCard {...baseCoverLetter} />);
        expect(screen.getByText('My Cover Letter')).toBeInTheDocument();
        expect(screen.getByText('Cover Letter')).toBeInTheDocument();
        expect(screen.queryByText('Default')).not.toBeInTheDocument();
    });
});
