import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Carousel from './Carousel';

// Helper to mock scroll dimensions on the scroll container
function setScrollDimensions(
    el: HTMLElement,
    scrollLeft: number,
    clientWidth: number,
    scrollWidth: number,
) {
    Object.defineProperty(el, 'scrollLeft', { value: scrollLeft, writable: true, configurable: true });
    Object.defineProperty(el, 'clientWidth', { value: clientWidth, configurable: true });
    Object.defineProperty(el, 'scrollWidth', { value: scrollWidth, configurable: true });
}

// Stub ResizeObserver
beforeEach(() => {
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() { }
            unobserve() { }
            disconnect() { }
        },
    );
});

describe('Carousel', () => {
    it('renders children', () => {
        render(
            <Carousel>
                <div>Card 1</div>
                <div>Card 2</div>
            </Carousel>,
        );
        expect(screen.getByText('Card 1')).toBeInTheDocument();
        expect(screen.getByText('Card 2')).toBeInTheDocument();
    });

    it('has data-testid="carousel"', () => {
        render(<Carousel><div>child</div></Carousel>);
        expect(screen.getByTestId('carousel')).toBeInTheDocument();
    });

    it('applies optional className', () => {
        render(<Carousel className="my-class"><div>child</div></Carousel>);
        expect(screen.getByTestId('carousel')).toHaveClass('my-class');
    });

    it('hides left arrow when scrolled to start', () => {
        render(
            <Carousel>
                <div>Card</div>
            </Carousel>,
        );
        // By default scrollLeft is 0, so left arrow should not be present
        expect(screen.queryByLabelText('Scroll left')).not.toBeInTheDocument();
    });

    it('hides right arrow when content does not overflow', () => {
        render(
            <Carousel>
                <div>Card</div>
            </Carousel>,
        );
        // Default: scrollWidth === clientWidth (no overflow), so right arrow hidden
        expect(screen.queryByLabelText('Scroll right')).not.toBeInTheDocument();
    });

    it('shows right arrow when content overflows', () => {
        render(
            <Carousel>
                <div>Card 1</div>
                <div>Card 2</div>
            </Carousel>,
        );

        const scrollContainer = screen.getByTestId('carousel').querySelector('[class*="overflow-x-auto"]')!;
        setScrollDimensions(scrollContainer as HTMLElement, 0, 400, 1200);
        fireEvent.scroll(scrollContainer);

        expect(screen.getByLabelText('Scroll right')).toBeInTheDocument();
        expect(screen.queryByLabelText('Scroll left')).not.toBeInTheDocument();
    });

    it('shows both arrows when scrolled to middle', () => {
        render(
            <Carousel>
                <div>Card</div>
            </Carousel>,
        );

        const scrollContainer = screen.getByTestId('carousel').querySelector('[class*="overflow-x-auto"]')!;
        setScrollDimensions(scrollContainer as HTMLElement, 300, 400, 1200);
        fireEvent.scroll(scrollContainer);

        expect(screen.getByLabelText('Scroll left')).toBeInTheDocument();
        expect(screen.getByLabelText('Scroll right')).toBeInTheDocument();
    });

    it('hides right arrow when scrolled to end', () => {
        render(
            <Carousel>
                <div>Card</div>
            </Carousel>,
        );

        const scrollContainer = screen.getByTestId('carousel').querySelector('[class*="overflow-x-auto"]')!;
        setScrollDimensions(scrollContainer as HTMLElement, 800, 400, 1200);
        fireEvent.scroll(scrollContainer);

        expect(screen.getByLabelText('Scroll left')).toBeInTheDocument();
        expect(screen.queryByLabelText('Scroll right')).not.toBeInTheDocument();
    });

    it('calls scrollBy when right arrow is clicked', async () => {
        render(
            <Carousel>
                <div>Card</div>
            </Carousel>,
        );

        const scrollContainer = screen.getByTestId('carousel').querySelector('[class*="overflow-x-auto"]')!;
        setScrollDimensions(scrollContainer as HTMLElement, 0, 400, 1200);
        fireEvent.scroll(scrollContainer);

        const scrollBySpy = vi.fn();
        scrollContainer.scrollBy = scrollBySpy;

        await userEvent.setup().click(screen.getByLabelText('Scroll right'));
        expect(scrollBySpy).toHaveBeenCalledWith({ left: 300, behavior: 'smooth' });
    });

    it('calls scrollBy when left arrow is clicked', async () => {
        render(
            <Carousel>
                <div>Card</div>
            </Carousel>,
        );

        const scrollContainer = screen.getByTestId('carousel').querySelector('[class*="overflow-x-auto"]')!;
        setScrollDimensions(scrollContainer as HTMLElement, 500, 400, 1200);
        fireEvent.scroll(scrollContainer);

        const scrollBySpy = vi.fn();
        scrollContainer.scrollBy = scrollBySpy;

        await userEvent.setup().click(screen.getByLabelText('Scroll left'));
        expect(scrollBySpy).toHaveBeenCalledWith({ left: -300, behavior: 'smooth' });
    });

    it('scroll container has snap classes for touch/swipe support', () => {
        render(
            <Carousel>
                <div>Card</div>
            </Carousel>,
        );

        const scrollContainer = screen.getByTestId('carousel').querySelector('[class*="overflow-x-auto"]')!;
        expect(scrollContainer).toHaveClass('snap-x');
        expect(scrollContainer).toHaveClass('snap-mandatory');
        expect(scrollContainer).toHaveClass('scroll-smooth');
    });
});
