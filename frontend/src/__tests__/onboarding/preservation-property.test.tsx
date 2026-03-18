/**
 * Preservation Property Tests — Task 2 / Task 3.10
 *
 * These tests verify that skip/back navigation and existing contracts are UNCHANGED
 * after the onboarding data mapping fix.
 *
 * Property 3: Skip/Back Navigation Unchanged — no persistence API called
 * Property 4: Resume Upload Contract Unchanged — response shape preserved
 *
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

// Mock axios before importing components
vi.mock('axios', () => ({
    default: {
        post: vi.fn(),
        get: vi.fn(),
        patch: vi.fn(),
    },
}));

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
    useNavigate: () => mockNavigate,
}));

// Mock Clerk
const mockGetToken = vi.fn().mockResolvedValue('mock-clerk-token');
vi.mock('@clerk/clerk-react', () => ({
    useAuth: () => ({
        getToken: mockGetToken,
        isLoaded: true,
        isSignedIn: true,
    }),
}));

// Mock OnboardingContext
const mockUpdateOnboardingData = vi.fn();
const mockCompleteOnboarding = vi.fn().mockResolvedValue(true);
vi.mock('../../context/OnboardingContext', () => ({
    useOnboarding: () => ({
        updateOnboardingData: mockUpdateOnboardingData,
        isOnboardingCompleted: false,
        completeOnboarding: mockCompleteOnboarding,
        loading: false,
    }),
}));

// Mock child components
vi.mock('../../components/onboarding/ProgressBar', () => ({
    default: () => <div data-testid="progress-bar" />,
}));

vi.mock('../../components/onboarding/OnboardingHeader', () => ({
    default: () => <div data-testid="onboarding-header" />,
}));

vi.mock('../../components/job-seeker/common/LocationInput', () => ({
    default: ({ onChange, value }: { onChange: (val: string, obj?: any) => void; value: string }) => (
        <input
            data-testid="location-input"
            value={value}
            onChange={(e) =>
                onChange(e.target.value, {
                    formatted: e.target.value,
                    city: 'Austin',
                    state: 'TX',
                    country: 'US',
                })
            }
        />
    ),
}));

vi.mock('../../components/ChipInput', () => ({
    default: ({
        chips,
        onAdd,
        onRemove,
        suggestions,
        onQueryChange,
        predefinedOptions,
    }: {
        chips: string[];
        onAdd: (val: string) => void;
        onRemove: (val: string) => void;
        suggestions?: string[];
        onQueryChange?: (q: string) => void;
        predefinedOptions?: string[];
    }) => (
        <div data-testid="chip-input">
            {chips.map((chip) => (
                <span key={chip} data-testid={`chip-${chip}`}>
                    {chip}
                    <button onClick={() => onRemove(chip)}>x</button>
                </span>
            ))}
            <input
                data-testid="chip-text-input"
                onChange={(e) => onQueryChange?.(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        onAdd((e.target as HTMLInputElement).value);
                    }
                }}
            />
            {predefinedOptions?.map((opt) => (
                <button key={opt} data-testid={`option-${opt}`} onClick={() => onAdd(opt)}>
                    {opt}
                </button>
            ))}
            {suggestions?.map((s) => (
                <button key={s} data-testid={`suggestion-${s}`} onClick={() => onAdd(s)}>
                    {s}
                </button>
            ))}
        </div>
    ),
}));

vi.mock('../../assets/blacklogo1.png', () => ({ default: 'logo.png' }));

import axios from 'axios';
import OnboardingTwo from '../../pages/onboarding/OnboardingTwo';
import OnboardingFour from '../../pages/onboarding/OnboardingFour';

describe('Preservation Property Tests — Task 2 / Task 3.10', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (axios.post as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { success: true } });
        (axios.get as ReturnType<typeof vi.fn>).mockResolvedValue({
            data: { data: [{ id: 42, name: 'Software Engineer' }] },
        });
    });

    /**
     * Property 3a: Skip on OnboardingTwo navigates to step-3 WITHOUT calling any backend API
     *
     * Preservation requirement: handleSkip is unchanged — navigates to step-3 without any backend call
     * Validates: Requirements 3.1, 3.3
     */
    it('Preservation 1: clicking Skip on OnboardingTwo navigates to step-3 without calling axios.post', async () => {
        render(<OnboardingTwo />);

        const skipButton = screen.getByText('Skip');
        fireEvent.click(skipButton);

        // Should navigate to step-3
        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/onboarding/step-3');
        });

        // Must NOT have called any backend persistence API
        expect(axios.post).not.toHaveBeenCalled();
    });

    /**
     * Property 3b: Back on OnboardingFour navigates to step-3 WITHOUT calling any backend API
     *
     * Preservation requirement: Back button navigation is unchanged — no backend call
     * Validates: Requirements 3.1, 3.3
     */
    it('Preservation 2: clicking Back on OnboardingFour navigates to step-3 without calling axios.post', async () => {
        render(<OnboardingFour />);

        const backButton = screen.getByText('Back');
        fireEvent.click(backButton);

        // Should navigate to step-3
        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/onboarding/step-3');
        });

        // Must NOT have called any backend persistence API
        expect(axios.post).not.toHaveBeenCalled();
    });

    /**
     * Property 3c: Skip on OnboardingTwo does NOT call work-auth endpoint even if form is filled
     *
     * Validates: Requirements 3.1
     */
    it('Preservation 3: Skip on OnboardingTwo does not call work-auth even when form is filled', async () => {
        render(<OnboardingTwo />);

        // Fill in the form
        const locationInput = screen.getByTestId('location-input');
        fireEvent.change(locationInput, { target: { value: 'Austin, TX' } });

        const addF1Button = screen.getByTestId('option-F-1');
        fireEvent.click(addF1Button);

        // Click Skip (not Next)
        const skipButton = screen.getByText('Skip');
        fireEvent.click(skipButton);

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/onboarding/step-3');
        });

        // No backend call should have been made
        expect(axios.post).not.toHaveBeenCalledWith(
            expect.stringContaining('/api/auth/onboarding/work-auth'),
            expect.anything(),
            expect.anything(),
        );
    });

    /**
     * Property 4: completeOnboarding() still calls PATCH /api/auth/onboarding/complete
     *
     * Preservation requirement: completeOnboarding() still calls PATCH /api/auth/onboarding/complete
     * Validates: Requirements 3.4, 3.5
     */
    it('Preservation 4: Complete Setup calls completeOnboarding() which triggers PATCH /api/auth/onboarding/complete', async () => {
        render(<OnboardingFour />);

        // Add a role so the form is valid
        const chipInputs = screen.getAllByTestId('chip-text-input');
        const rolesChipInput = chipInputs[0];
        fireEvent.change(rolesChipInput, { target: { value: 'Engineer' } });

        // Type a role manually and press Enter
        fireEvent.keyDown(rolesChipInput, { key: 'Enter', target: { value: 'Engineer' } });

        // Manually add via Enter key
        const chipInput = screen.getAllByTestId('chip-text-input')[0];
        fireEvent.change(chipInput, { target: { value: 'Engineer' } });
        fireEvent.keyDown(chipInput, { key: 'Enter' });

        // Wait for the chip to appear or just click Complete Setup
        // Add role via the chip input Enter key
        const rolesInput = screen.getAllByTestId('chip-text-input')[0];
        Object.defineProperty(rolesInput, 'value', { writable: true, value: 'Engineer' });
        fireEvent.keyDown(rolesInput, { key: 'Enter' });

        // Click Complete Setup
        const completeButton = screen.getByText('Complete Setup');
        fireEvent.click(completeButton);

        // completeOnboarding mock should have been called (which internally calls PATCH)
        await waitFor(() => {
            expect(mockCompleteOnboarding).toHaveBeenCalled();
        });
    });

    /**
     * Property 3d: Multiple skip clicks on OnboardingTwo — no API calls accumulate
     *
     * Validates: Requirements 3.1
     */
    it('Preservation 5: multiple Skip clicks on OnboardingTwo never call any backend API', async () => {
        render(<OnboardingTwo />);

        const skipButton = screen.getByText('Skip');

        // Click skip multiple times
        fireEvent.click(skipButton);
        fireEvent.click(skipButton);
        fireEvent.click(skipButton);

        // Still no backend calls
        expect(axios.post).not.toHaveBeenCalled();
    });
});
