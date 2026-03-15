import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SectionEmpty from './SectionEmpty';

describe('SectionEmpty', () => {
    it('renders the provided message', () => {
        render(
            <MemoryRouter>
                <SectionEmpty message="No recent jobs found." />
            </MemoryRouter>
        );
        expect(screen.getByText('No recent jobs found.')).toBeInTheDocument();
    });

    it('does not render a CTA link when actionLabel and actionHref are not provided', () => {
        render(
            <MemoryRouter>
                <SectionEmpty message="Nothing here" />
            </MemoryRouter>
        );
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    it('renders a CTA link when both actionLabel and actionHref are provided', () => {
        render(
            <MemoryRouter>
                <SectionEmpty
                    message="No documents yet"
                    actionLabel="Create Resume"
                    actionHref="/resume-builder"
                />
            </MemoryRouter>
        );
        const link = screen.getByRole('link', { name: 'Create Resume' });
        expect(link).toBeInTheDocument();
        expect(link).toHaveAttribute('href', '/resume-builder');
    });

    it('does not render a CTA link when only actionLabel is provided', () => {
        render(
            <MemoryRouter>
                <SectionEmpty message="Empty" actionLabel="Go" />
            </MemoryRouter>
        );
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    it('does not render a CTA link when only actionHref is provided', () => {
        render(
            <MemoryRouter>
                <SectionEmpty message="Empty" actionHref="/somewhere" />
            </MemoryRouter>
        );
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    it('has the section-empty test id', () => {
        render(
            <MemoryRouter>
                <SectionEmpty message="Empty state" />
            </MemoryRouter>
        );
        expect(screen.getByTestId('section-empty')).toBeInTheDocument();
    });
});
