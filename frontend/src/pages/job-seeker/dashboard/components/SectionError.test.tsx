import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SectionError from './SectionError';

describe('SectionError', () => {
    it('renders the default error message when no message prop is provided', () => {
        render(<SectionError onRetry={() => { }} />);
        expect(
            screen.getByText('Unable to load data. Please try again.')
        ).toBeInTheDocument();
    });

    it('renders a custom error message when provided', () => {
        render(<SectionError message="Something went wrong" onRetry={() => { }} />);
        expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });

    it('renders a Retry button', () => {
        render(<SectionError onRetry={() => { }} />);
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    });

    it('calls onRetry when the Retry button is clicked', () => {
        const onRetry = vi.fn();
        render(<SectionError onRetry={onRetry} />);
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
        expect(onRetry).toHaveBeenCalledOnce();
    });

    it('has the section-error test id for integration targeting', () => {
        render(<SectionError onRetry={() => { }} />);
        expect(screen.getByTestId('section-error')).toBeInTheDocument();
    });
});
