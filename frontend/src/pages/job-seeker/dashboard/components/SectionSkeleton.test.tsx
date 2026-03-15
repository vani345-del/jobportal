import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SectionSkeleton from './SectionSkeleton';

describe('SectionSkeleton', () => {
    it('renders default 3 skeleton cards', () => {
        const { container } = render(<SectionSkeleton variant="job" />);
        const wrapper = screen.getByTestId('section-skeleton');
        expect(wrapper.children).toHaveLength(3);
    });

    it('renders the specified count of skeleton cards', () => {
        render(<SectionSkeleton variant="job" count={5} />);
        const wrapper = screen.getByTestId('section-skeleton');
        expect(wrapper.children).toHaveLength(5);
    });

    it('renders job variant with logo placeholder and tag bars', () => {
        const { container } = render(<SectionSkeleton variant="job" count={1} />);
        // Job skeleton has a round logo placeholder
        const circles = container.querySelectorAll('.rounded-full');
        expect(circles.length).toBeGreaterThan(0);
    });

    it('renders company variant with logo and button placeholder', () => {
        const { container } = render(<SectionSkeleton variant="company" count={1} />);
        // Company skeleton has a square-ish logo placeholder
        const logos = container.querySelectorAll('.rounded-lg');
        expect(logos.length).toBeGreaterThan(0);
    });

    it('renders blog variant with image placeholder', () => {
        const { container } = render(<SectionSkeleton variant="blog" count={1} />);
        // Blog skeleton has a tall image area
        const images = container.querySelectorAll('.h-36');
        expect(images).toHaveLength(1);
    });

    it('renders doc variant with document preview placeholder', () => {
        const { container } = render(<SectionSkeleton variant="doc" count={1} />);
        // Doc skeleton has a preview area
        const previews = container.querySelectorAll('.h-40');
        expect(previews).toHaveLength(1);
    });

    it('applies animate-pulse to skeleton elements', () => {
        const { container } = render(<SectionSkeleton variant="job" count={1} />);
        const pulsingElements = container.querySelectorAll('.animate-pulse');
        expect(pulsingElements.length).toBeGreaterThan(0);
    });
});
