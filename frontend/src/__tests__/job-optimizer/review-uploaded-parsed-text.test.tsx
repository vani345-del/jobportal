import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import jobOptimizerReducer, {
    setJobContext,
    setSelectedResumeId,
    setOptimizedResumeId,
} from '../../store/slices/resume-builder/jobOptimizerSlice';
import AIResumeReview from '../../pages/job-seeker/resume-builder/job-optimizer/AIResumeReview';

const mockGetToken = vi.fn().mockResolvedValue('mock-token');

vi.mock('@clerk/clerk-react', () => ({
    useAuth: () => ({
        getToken: mockGetToken,
        isLoaded: true,
        isSignedIn: true,
    }),
}));

vi.mock('../../components/layout/DashboardNavbar', () => ({
    default: () => <div data-testid="dashboard-navbar" />,
}));

vi.mock('../../services/jobMatchApi', () => ({
    jobMatchApi: {
        getResult: vi.fn(),
    },
}));

vi.mock('../../pages/job-seeker/resume-builder/api/resumeBuilderApi', () => ({
    resumeBuilderApi: {
        fetchResume: vi.fn(async (id: number) => {
            // Source uploaded resume: parsed_text only, no structured sections.
            if (id === 1) {
                return {
                    data: {
                        data: {
                            id: 1,
                            is_manual: true,
                            headline: '',
                            about: '',
                            parsed_text:
                                'Built REST APIs in Node.js and improved latency by 20%. Skills include Node.js, PostgreSQL, Docker.',
                            experiences: [],
                            educations: [],
                            projects: [],
                            profile_skills: [],
                        },
                    },
                };
            }

            // Optimized resume with both extracted-existing and AI-added items.
            return {
                data: {
                    data: {
                        id: 2,
                        is_manual: false,
                        headline: 'Backend Engineer',
                        about:
                            'Backend engineer with experience building REST APIs in Node.js and optimizing latency.',
                        parsed_text: '',
                        experiences: [
                            {
                                job_role: { name: 'Backend Engineer' },
                                company_name: 'Tech Corp',
                                start_date: '2022-01-01',
                                end_date: null,
                                is_current: true,
                                description:
                                    '• Built REST APIs in Node.js and improved latency by 20%\n• Led migration to AWS and reduced infra costs by 15%',
                            },
                        ],
                        educations: [],
                        projects: [],
                        profile_skills: [
                            { skill: { name: 'Node.js' } },
                            { skill: { name: 'AWS' } },
                        ],
                    },
                },
            };
        }),
    },
}));

describe('AIResumeReview - uploaded parsed_text diff behavior', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('marks parsed_text-existing content as unchanged and only true new content as AI added', async () => {
        const store = configureStore({
            reducer: {
                jobOptimizer: jobOptimizerReducer,
            },
        });

        store.dispatch(
            setJobContext({
                jobTitle: 'Backend Engineer',
                jobDescription:
                    'Looking for backend engineer with Node.js, PostgreSQL, Docker and AWS experience.',
                source: 'manual',
            })
        );
        store.dispatch(setSelectedResumeId(1));
        store.dispatch(setOptimizedResumeId(2));

        render(
            <Provider store={store}>
                <MemoryRouter initialEntries={['/resume-builder/job-optimizer/review']}>
                    <Routes>
                        <Route path="/resume-builder/job-optimizer/review" element={<AIResumeReview />} />
                        <Route path="/resume-builder/job-optimizer/input" element={<div>Input page</div>} />
                    </Routes>
                </MemoryRouter>
            </Provider>
        );

        await waitFor(() => {
            expect(screen.queryByText(/Analyzing your optimized resume/i)).toBeNull();
        });

        await screen.findByText(/Make Your Resume Shine/i);

        const addedMarkers = screen.queryAllByText(/AI Added:|After:/i);
        const removedMarkers = screen.queryAllByText(/Removed:|Before:/i);

        // Uploaded resume review must have additions...
        expect(addedMarkers.length).toBeGreaterThan(0);
        // ...and at least one non-added marker (not all-green output).
        expect(removedMarkers.length).toBeGreaterThan(0);
    });
});
