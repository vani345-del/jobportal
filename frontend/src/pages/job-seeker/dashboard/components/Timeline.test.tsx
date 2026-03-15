import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Timeline from './Timeline';

describe('Timeline', () => {
    it('renders the section heading', () => {
        render(<Timeline />);
        expect(screen.getByText('Your Job Search Process')).toBeInTheDocument();
    });

    it('renders all 5 timeline step labels', () => {
        render(<Timeline />);
        expect(screen.getByText('Connect & "Accepted"')).toBeInTheDocument();
        expect(screen.getByText('Profile Copy From Resume')).toBeInTheDocument();
        expect(screen.getByText('Synced (Steps for Job Search)')).toBeInTheDocument();
        expect(screen.getByText('Track Resume and Compass')).toBeInTheDocument();
        expect(screen.getByText('Global Market Capability')).toBeInTheDocument();
    });

    it('renders the horizontal progress line', () => {
        const { container } = render(<Timeline />);
        const line = container.querySelector('.bg-gray-200.h-0\\.5');
        expect(line).toBeInTheDocument();
    });

    it('applies green border classes to completed steps', () => {
        const { container } = render(<Timeline />);
        const circles = container.querySelectorAll('.rounded-full.border-2');
        // First 3 steps are completed
        for (let i = 0; i < 3; i++) {
            expect(circles[i].className).toContain('border-[#059669]');
        }
    });

    it('renders green filled dots inside completed steps', () => {
        const { container } = render(<Timeline />);
        const greenDots = container.querySelectorAll('.bg-\\[\\#059669\\].rounded-full:not(.border-2)');
        // 3 completed steps should have green inner dots
        expect(greenDots.length).toBe(3);
    });

    it('applies green background to the active step circle', () => {
        const { container } = render(<Timeline />);
        const circles = container.querySelectorAll('.rounded-full.border-2');
        // 4th step (index 3) is active
        expect(circles[3].className).toContain('bg-[#059669]');
    });

    it('renders a white dot inside the active step', () => {
        const { container } = render(<Timeline />);
        const circles = container.querySelectorAll('.rounded-full.border-2');
        const activeCircle = circles[3];
        const whiteDot = activeCircle.querySelector('.bg-white.rounded-full');
        expect(whiteDot).toBeInTheDocument();
    });

    it('applies gray border to the pending step', () => {
        const { container } = render(<Timeline />);
        const circles = container.querySelectorAll('.rounded-full.border-2');
        // 5th step (index 4) is pending
        expect(circles[4].className).toContain('border-gray-300');
    });

    it('applies green text to completed and active step labels', () => {
        render(<Timeline />);
        const completedLabel = screen.getByText('Profile Copy From Resume');
        expect(completedLabel.className).toContain('text-[#059669]');

        const activeLabel = screen.getByText('Track Resume and Compass');
        expect(activeLabel.className).toContain('text-[#059669]');
    });

    it('applies gray text to pending step labels', () => {
        render(<Timeline />);
        const pendingLabel = screen.getByText('Global Market Capability');
        expect(pendingLabel.className).toContain('text-gray-400');
    });
});
