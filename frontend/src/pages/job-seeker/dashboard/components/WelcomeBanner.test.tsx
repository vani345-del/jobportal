import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import WelcomeBanner from './WelcomeBanner';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('@clerk/clerk-react', () => ({
    useUser: () => ({
        user: { firstName: 'Alice' },
    }),
}));

const renderBanner = () =>
    render(
        <BrowserRouter>
            <WelcomeBanner />
        </BrowserRouter>
    );

describe('WelcomeBanner', () => {
    beforeEach(() => {
        mockNavigate.mockClear();
    });

    it('renders the welcome greeting with user first name', () => {
        renderBanner();
        expect(screen.getByText(/Welcome Alice/)).toBeInTheDocument();
    });

    it('renders the wave emoji', () => {
        renderBanner();
        expect(screen.getByText('👋')).toBeInTheDocument();
    });

    it('renders the subtitle text', () => {
        renderBanner();
        expect(
            screen.getByText('Pick up where you left off. Build, tailor, and land your next role faster.')
        ).toBeInTheDocument();
    });

    it('renders the green CTA banner heading', () => {
        renderBanner();
        expect(
            screen.getByText('Are you actively seeking new opportunities at this time?')
        ).toBeInTheDocument();
    });

    it('renders the CTA banner description', () => {
        renderBanner();
        expect(
            screen.getByText('Tell us so we can tailor jobs and career guidance just for you.')
        ).toBeInTheDocument();
    });

    it('renders the panda mascot image', () => {
        renderBanner();
        const img = screen.getByAltText('Pandas');
        expect(img).toBeInTheDocument();
        expect(img).toHaveAttribute(
            'src',
            'https://res.cloudinary.com/dinjlr7se/image/upload/v1770287090/3panda_yi2zla.png'
        );
    });

    it('renders the CTA button', () => {
        renderBanner();
        expect(screen.getByRole('button', { name: /start journey now/i })).toBeInTheDocument();
    });

    it('navigates to /job-match when CTA button is clicked', async () => {
        renderBanner();
        const button = screen.getByRole('button', { name: /start journey now/i });
        await userEvent.setup().click(button);
        expect(mockNavigate).toHaveBeenCalledWith('/job-match');
    });
});
