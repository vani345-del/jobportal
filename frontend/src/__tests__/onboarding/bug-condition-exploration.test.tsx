/**
 * Bug Condition Exploration Tests — Task 1
 *
 * These tests encode the EXPECTED behavior after the fix.
 * They are EXPECTED TO FAIL on unfixed code — failure confirms the bug exists.
 *
 * DO NOT modify these tests to make them pass.
 * DO NOT fix the source code in this task.
 *
 * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7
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

// Mock child components that have complex dependencies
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

describe('Bug Condition Exploration Tests — Task 1', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (axios.post as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { success: true } });
        (axios.get as ReturnType<typeof vi.fn>).mockResolvedValue({
            data: { data: [{ id: 42, name: 'Software Engineer' }] },
        });
    });

    /**
     * Test 1: OnboardingTwo — Next button should call POST /api/auth/onboarding/work-auth
     *
     * Bug Condition (1.1): handleNext only calls updateOnboardingData and navigate,
     * never calls any backend API.
     *
     * EXPECTED TO FAIL on unfixed code.
     * Validates: Requirements 1.1, 1.2, 1.3
     */
    it('Test 1: clicking Next on OnboardingTwo should call POST /api/auth/onboarding/work-auth', async () => {
        render(<OnboardingTwo />);

        // Fill in location
        const locationInput = screen.getByTestId('location-input');
        fireEvent.change(locationInput, { target: { value: 'Austin, TX' } });

        // Add a visa status chip
        const addF1Button = screen.getByTestId('option-F-1');
        fireEvent.click(addF1Button);

        // Click Next
        const nextButton = screen.getByText('Next');
        fireEvent.click(nextButton);

        // Assert axios.post was called with the work-auth endpoint
        await waitFor(() => {
            expect(axios.post).toHaveBeenCalledWith(
                expect.stringContaining('/api/auth/onboarding/work-auth'),
                expect.any(Object),
                expect.any(Object),
            );
        });
    });

    /**
     * Test 2: OnboardingFour — Complete Setup should call POST /api/auth/onboarding/preferences
     * with { id: 42, name: 'Software Engineer' }
     *
     * Bug Condition (1.4, 1.5): handleCompleteSetup only calls updateOnboardingData and navigate,
     * never calls any backend API. Also, IDs are discarded.
     *
     * EXPECTED TO FAIL on unfixed code.
     * Validates: Requirements 1.4, 1.5
     */
    it('Test 2: clicking Complete Setup on OnboardingFour should call POST /api/auth/onboarding/preferences with id', async () => {
        render(<OnboardingFour />);

        // Simulate typing a query to trigger suggestions (use first chip input = roles)
        const chipInputs = screen.getAllByTestId('chip-text-input');
        const rolesChipInput = chipInputs[0];
        fireEvent.change(rolesChipInput, { target: { value: 'Software' } });

        // Wait for suggestions to appear (fetchRoleSuggestions is debounced)
        await waitFor(() => {
            expect(screen.queryByTestId('suggestion-Software Engineer')).toBeTruthy();
        }, { timeout: 1000 });

        // Click the suggestion to add it (simulates search-selected entry with id=42)
        const suggestion = screen.getByTestId('suggestion-Software Engineer');
        fireEvent.click(suggestion);

        // Click Complete Setup
        const completeButton = screen.getByText('Complete Setup');
        fireEvent.click(completeButton);

        // Assert axios.post was called with preferences endpoint and correct payload
        await waitFor(() => {
            expect(axios.post).toHaveBeenCalledWith(
                expect.stringContaining('/api/auth/onboarding/preferences'),
                expect.objectContaining({
                    roles: expect.arrayContaining([
                        expect.objectContaining({ id: 42, name: 'Software Engineer' }),
                    ]),
                }),
                expect.any(Object),
            );
        });
    });

    /**
     * Test 3: fetchRoleSuggestions returns { id: 42, name: 'Software Engineer' } —
     * after selecting the suggestion, the submitted payload should contain id: 42
     *
     * Bug Condition (1.5): fetchRoleSuggestions maps r.name only, discarding id.
     * Even if a POST call were added, the id would be unavailable.
     *
     * EXPECTED TO FAIL on unfixed code.
     * Validates: Requirements 1.5
     */
    it('Test 3: selecting a role suggestion should preserve id=42 in the submitted payload', async () => {
        (axios.get as ReturnType<typeof vi.fn>).mockResolvedValue({
            data: { data: [{ id: 42, name: 'Software Engineer' }] },
        });

        render(<OnboardingFour />);

        // Trigger role suggestions (use first chip input = roles)
        const chipInputs = screen.getAllByTestId('chip-text-input');
        const rolesChipInput = chipInputs[0];
        fireEvent.change(rolesChipInput, { target: { value: 'Software' } });

        // Wait for suggestion to appear
        await waitFor(() => {
            expect(screen.queryByTestId('suggestion-Software Engineer')).toBeTruthy();
        }, { timeout: 1000 });

        // Select the suggestion
        fireEvent.click(screen.getByTestId('suggestion-Software Engineer'));

        // Click Complete Setup
        fireEvent.click(screen.getByText('Complete Setup'));

        // The submitted payload must contain id: 42 (not just the name string)
        await waitFor(() => {
            const postCalls = (axios.post as ReturnType<typeof vi.fn>).mock.calls;
            const preferencesCall = postCalls.find((call: any[]) =>
                typeof call[0] === 'string' && call[0].includes('/api/auth/onboarding/preferences'),
            );
            expect(preferencesCall).toBeDefined();
            const payload = preferencesCall![1];
            expect(payload.roles).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ id: 42 }),
                ]),
            );
        });
    });
});
