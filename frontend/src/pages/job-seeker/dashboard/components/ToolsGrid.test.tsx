import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import ToolsGrid from './ToolsGrid';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

const renderToolsGrid = () =>
    render(
        <BrowserRouter>
            <ToolsGrid />
        </BrowserRouter>
    );

describe('ToolsGrid', () => {
    beforeEach(() => {
        mockNavigate.mockClear();
    });

    it('renders exactly 4 tool cards', () => {
        renderToolsGrid();
        const buttons = screen.getAllByRole('button');
        expect(buttons).toHaveLength(4);
    });

    it('renders all tool titles', () => {
        renderToolsGrid();
        expect(screen.getByText('Resume Score Checker')).toBeInTheDocument();
        expect(screen.getByText('Panda Resume Builder')).toBeInTheDocument();
        expect(screen.getByText('Cover Letter Generator')).toBeInTheDocument();
        expect(screen.getByText('Your Job Compass')).toBeInTheDocument();
    });

    it('renders all tool descriptions', () => {
        renderToolsGrid();
        expect(screen.getByText(/Panda's AI checks ATS, keywords/)).toBeInTheDocument();
        expect(screen.getByText(/Panda makes it ATS-friendly, keyword-smart/)).toBeInTheDocument();
        expect(screen.getByText(/Panda makes it personalized, professional/)).toBeInTheDocument();
        expect(screen.getByText(/Panda scans your skills and experience/)).toBeInTheDocument();
    });

    it('renders icon images for each tool', () => {
        renderToolsGrid();
        expect(screen.getByAltText('Resume Score Checker')).toBeInTheDocument();
        expect(screen.getByAltText('Panda Resume Builder')).toBeInTheDocument();
        expect(screen.getByAltText('Cover Letter Generator')).toBeInTheDocument();
        expect(screen.getByAltText('Your Job Compass')).toBeInTheDocument();
    });

    it('navigates to /ats-check when Resume Score Checker is clicked', async () => {
        renderToolsGrid();
        const card = screen.getByText('Resume Score Checker').closest('[role="button"]')!;
        await userEvent.setup().click(card);
        expect(mockNavigate).toHaveBeenCalledWith('/ats-check');
    });

    it('navigates to /resume-builder when Panda Resume Builder is clicked', async () => {
        renderToolsGrid();
        const card = screen.getByText('Panda Resume Builder').closest('[role="button"]')!;
        await userEvent.setup().click(card);
        expect(mockNavigate).toHaveBeenCalledWith('/resume-builder');
    });

    it('navigates to /cover-letters when Cover Letter Generator is clicked', async () => {
        renderToolsGrid();
        const card = screen.getByText('Cover Letter Generator').closest('[role="button"]')!;
        await userEvent.setup().click(card);
        expect(mockNavigate).toHaveBeenCalledWith('/cover-letters');
    });

    it('navigates to /job-match when Your Job Compass is clicked', async () => {
        renderToolsGrid();
        const card = screen.getByText('Your Job Compass').closest('[role="button"]')!;
        await userEvent.setup().click(card);
        expect(mockNavigate).toHaveBeenCalledWith('/job-match');
    });
});
