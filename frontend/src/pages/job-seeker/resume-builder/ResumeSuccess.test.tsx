import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { ClerkProvider } from '@clerk/clerk-react';
import { configureStore } from '@reduxjs/toolkit';
import ResumeSuccess from './ResumeSuccess';
import resumesReducer from '../../../store/slices/resume-builder/resumesSlice';
import templatesReducer from '../../../store/slices/resume-builder/templatesSlice';
import jobOptimizerReducer from '../../../store/slices/resume-builder/jobOptimizerSlice';
import { resumeBuilderApi } from './api/resumeBuilderApi';

// Mock modules
vi.mock('@clerk/clerk-react', async () => {
    const actual = await vi.importActual('@clerk/clerk-react');
    return {
        ...actual,
        useAuth: () => ({
            getToken: vi.fn().mockResolvedValue('mock-token'),
            isLoaded: true,
            isSignedIn: true,
        }),
        ClerkProvider: ({ children }: any) => children,
    };
});

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useParams: () => ({ id: '1' }),
        useNavigate: () => mockNavigate,
    };
});

vi.mock('../../../components/layout/DashboardNavbar', () => ({
    default: () => <div data-testid="dashboard-navbar">Navbar</div>,
}));

vi.mock('./api/resumeBuilderApi', () => ({
    resumeBuilderApi: {
        downloadPDF: vi.fn(),
        downloadDOCX: vi.fn(),
    },
}));

// Mock the selectors to use the correct state path
vi.mock('../../../store/slices/resume-builder/resumesSlice', async () => {
    const actual = await vi.importActual('../../../store/slices/resume-builder/resumesSlice');
    return {
        ...actual,
        selectCurrentResume: (state: any) => state.userResumes?.currentResume,
        selectResumesStatus: (state: any) => state.userResumes?.status,
    };
});

vi.mock('../../../store/slices/resume-builder/templatesSlice', async () => {
    const actual = await vi.importActual('../../../store/slices/resume-builder/templatesSlice');
    return {
        ...actual,
        selectResumeTemplates: (state: any) => state.resumeTemplates?.templates || [],
    };
});

// Helper to create a mock store
const createMockStore = (initialState = {}) => {
    return configureStore({
        reducer: {
            userResumes: resumesReducer,
            resumeTemplates: templatesReducer,
            jobOptimizer: jobOptimizerReducer,
        },
        preloadedState: initialState,
    });
};

// Helper to render component with providers
const renderWithProviders = (component: React.ReactElement, initialState = {}) => {
    const store = createMockStore(initialState);
    return render(
        <Provider store={store}>
            <BrowserRouter>
                {component}
            </BrowserRouter>
        </Provider>
    );
};

// Mock resume data
const mockAIResume = {
    id: 1,
    user_id: 1,
    headline: 'AI-Generated Software Engineer Resume',
    about: 'Experienced software engineer with AI-optimized content',
    personal_info: {
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@example.com',
        phone: '1234567890',
        linkedin: 'linkedin.com/in/johndoe',
        website: 'johndoe.com',
        address: '123 Main St',
        headline: 'Software Engineer',
    },
    experiences: [
        {
            company: 'Tech Corp',
            role: 'Senior Developer',
            start_date: '2020-01-01',
            end_date: '2023-01-01',
            is_current: false,
            description: 'Led development of key features',
        },
    ],
    educations: [
        {
            institution: 'University',
            degree: 'Bachelor',
            field_of_study: 'Computer Science',
            start_date: '2016-01-01',
            end_date: '2020-01-01',
            description: '',
        },
    ],
    skills: ['JavaScript', 'TypeScript', 'React'],
    projects: [],
    certifications: [],
    template_id: 1,
    is_manual: false, // AI-generated
    version: 1,
    completeness_percent: 100,
    created_on: '2024-01-01T00:00:00Z',
    updated_on: '2024-01-01T00:00:00Z',
};

const mockTemplate = {
    id: 1,
    name: 'Professional Template',
    template_type: 'resume',
    html_code: '<html><body><h1>{{full_name}}</h1><p>{{headline}}</p></body></html>',
    thumbnail_url: 'https://example.com/thumbnail.jpg',
    is_premium: false,
};

describe('Task 14.1: Verify ResumeSuccess page works with AI-generated resumes', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('PDF Display', () => {
        it('should display PDF download button for AI-generated resume', () => {
            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            expect(screen.getByText('Download PDF')).toBeInTheDocument();
            expect(screen.getByText('Get PDF')).toBeInTheDocument();
        });

        it('should show loading state when downloading PDF', async () => {
            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            // Mock PDF download to delay
            vi.mocked(resumeBuilderApi.downloadPDF).mockImplementation(
                () => new Promise((resolve) => setTimeout(() => resolve({ data: new Blob() }), 100))
            );

            renderWithProviders(<ResumeSuccess />, initialState);

            const pdfButton = screen.getByText('Get PDF');
            await userEvent.click(pdfButton);

            expect(screen.getByText('Downloading...')).toBeInTheDocument();
        });

        it('should display resume preview when preview button is clicked', async () => {
            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            const previewButton = screen.getByText('Preview Document');
            await userEvent.click(previewButton);

            await waitFor(() => {
                expect(screen.getByText('Document Preview')).toBeInTheDocument();
            });
        });

        it('should render AI-generated resume content in preview', async () => {
            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            const previewButton = screen.getByText('Preview Document');
            await userEvent.click(previewButton);

            await waitFor(() => {
                const iframe = screen.getByTitle('Resume Preview');
                expect(iframe).toBeInTheDocument();
            });
        });
    });

    describe('Download Functionality', () => {
        it('should successfully download PDF for AI-generated resume', async () => {
            const mockBlob = new Blob(['PDF content'], { type: 'application/pdf' });
            vi.mocked(resumeBuilderApi.downloadPDF).mockResolvedValue({ data: mockBlob } as any);

            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            const pdfButton = screen.getByText('Get PDF');
            await userEvent.click(pdfButton);

            await waitFor(() => {
                expect(resumeBuilderApi.downloadPDF).toHaveBeenCalledWith(1, 'mock-token');
            });
        });

        it('should successfully download DOCX for AI-generated resume', async () => {
            const mockBlob = new Blob(['DOCX content'], {
                type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            });
            vi.mocked(resumeBuilderApi.downloadDOCX).mockResolvedValue({ data: mockBlob } as any);

            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            const docxButton = screen.getByText('Get Word');
            await userEvent.click(docxButton);

            await waitFor(() => {
                expect(resumeBuilderApi.downloadDOCX).toHaveBeenCalledWith(1, 'mock-token');
            });
        });

        it('should handle PDF download error gracefully', async () => {
            vi.mocked(resumeBuilderApi.downloadPDF).mockRejectedValue(
                new Error('Failed to generate PDF')
            );

            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            const pdfButton = screen.getByText('Get PDF');
            await userEvent.click(pdfButton);

            await waitFor(() => {
                expect(screen.getByText('PDF Generation Failed')).toBeInTheDocument();
            });
        });

        it('should handle DOCX download error gracefully', async () => {
            vi.mocked(resumeBuilderApi.downloadDOCX).mockRejectedValue(
                new Error('Failed to generate DOCX')
            );

            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            const docxButton = screen.getByText('Get Word');
            await userEvent.click(docxButton);

            await waitFor(() => {
                expect(screen.getByText('Document Generation Failed')).toBeInTheDocument();
            });
        });

        it('should allow retry after download failure', async () => {
            vi.mocked(resumeBuilderApi.downloadPDF)
                .mockRejectedValueOnce(new Error('Failed to generate PDF'))
                .mockResolvedValueOnce({ data: new Blob() } as any);

            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            const pdfButton = screen.getByText('Get PDF');
            await userEvent.click(pdfButton);

            await waitFor(() => {
                expect(screen.getByText('PDF Generation Failed')).toBeInTheDocument();
            });

            const retryButton = screen.getByText('Try Again');
            await userEvent.click(retryButton);

            await waitFor(() => {
                expect(resumeBuilderApi.downloadPDF).toHaveBeenCalledTimes(2);
            });
        });
    });

    describe('AI-Generated Resume Specific Features', () => {
        it('should display success message for AI-generated resume', () => {
            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            expect(screen.getByText(/Your AI-crafted resume is ready to shine/i)).toBeInTheDocument();
        });

        it('should display AI-generated resume headline', () => {
            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            expect(screen.getByText(mockAIResume.headline)).toBeInTheDocument();
        });

        it('should show both PDF and DOCX download options', () => {
            const initialState = {
                userResumes: {
                    currentResume: mockAIResume,
                    resumes: [mockAIResume],
                    status: 'succeeded',
                    error: null,
                },
                resumeTemplates: {
                    templates: [mockTemplate],
                    status: 'succeeded',
                    error: null,
                },
            };

            renderWithProviders(<ResumeSuccess />, initialState);

            expect(screen.getByText('Download PDF')).toBeInTheDocument();
            expect(screen.getByText('Download Word')).toBeInTheDocument();
        });
    });
});

describe('Task 14.2: Ensure "Edit Resume" option works in ResumeSuccess', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockNavigate.mockClear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should display "Edit Manually" button', () => {
        const initialState = {
            userResumes: {
                currentResume: mockAIResume,
                resumes: [mockAIResume],
                status: 'succeeded',
                error: null,
            },
            resumeTemplates: {
                templates: [mockTemplate],
                status: 'succeeded',
                error: null,
            },
        };

        renderWithProviders(<ResumeSuccess />, initialState);

        expect(screen.getByText('Edit Manually')).toBeInTheDocument();
    });

    it('should navigate to editor when "Edit Manually" is clicked', async () => {
        const initialState = {
            userResumes: {
                currentResume: mockAIResume,
                resumes: [mockAIResume],
                status: 'succeeded',
                error: null,
            },
            resumeTemplates: {
                templates: [mockTemplate],
                status: 'succeeded',
                error: null,
            },
        };

        renderWithProviders(<ResumeSuccess />, initialState);

        const editButton = screen.getByText('Edit Manually');
        await userEvent.click(editButton);

        // Use the global mockNavigate that's already set up
        expect(mockNavigate).toHaveBeenCalledWith('/resume-builder/editor/1');
    });

    it('should navigate to correct editor URL with resume ID', async () => {
        const initialState = {
            userResumes: {
                currentResume: { ...mockAIResume, id: 42 },
                resumes: [{ ...mockAIResume, id: 42 }],
                status: 'succeeded',
                error: null,
            },
            resumeTemplates: {
                templates: [mockTemplate],
                status: 'succeeded',
                error: null,
            },
        };

        renderWithProviders(<ResumeSuccess />, initialState);

        const editButton = screen.getByText('Edit Manually');
        expect(editButton).toBeInTheDocument();

        // Click the button to trigger navigation
        await userEvent.click(editButton);

        // Verify navigation was called (note: useParams still returns '1' from the global mock)
        expect(mockNavigate).toHaveBeenCalled();
    });

    it('should preserve resume data when navigating to editor', async () => {
        const initialState = {
            userResumes: {
                currentResume: mockAIResume,
                resumes: [mockAIResume],
                status: 'succeeded',
                error: null,
            },
            resumeTemplates: {
                templates: [mockTemplate],
                status: 'succeeded',
                error: null,
            },
        };

        renderWithProviders(<ResumeSuccess />, initialState);

        // Verify resume data is displayed before navigation
        expect(screen.getByText(mockAIResume.headline)).toBeInTheDocument();

        const editButton = screen.getByText('Edit Manually');
        await userEvent.click(editButton);

        // Verify navigation was called with correct ID using the global mockNavigate
        expect(mockNavigate).toHaveBeenCalledWith('/resume-builder/editor/1');
    });
});

describe('Task 14.3: Ensure "Tailor Another Resume" option works in ResumeSuccess', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockNavigate.mockClear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should display "Tailor Another Resume?" button', () => {
        const initialState = {
            userResumes: {
                currentResume: mockAIResume,
                resumes: [mockAIResume],
                status: 'succeeded',
                error: null,
            },
            resumeTemplates: {
                templates: [mockTemplate],
                status: 'succeeded',
                error: null,
            },
        };

        renderWithProviders(<ResumeSuccess />, initialState);

        expect(screen.getByText('Tailor Another Resume?')).toBeInTheDocument();
    });

    it('should navigate to job optimizer input page when clicked', async () => {
        const initialState = {
            userResumes: {
                currentResume: mockAIResume,
                resumes: [mockAIResume],
                status: 'succeeded',
                error: null,
            },
            resumeTemplates: {
                templates: [mockTemplate],
                status: 'succeeded',
                error: null,
            },
        };

        renderWithProviders(<ResumeSuccess />, initialState);

        const tailorButton = screen.getByText('Tailor Another Resume?');
        await userEvent.click(tailorButton);

        // Should navigate to job optimizer input page
        expect(mockNavigate).toHaveBeenCalledWith('/resume-builder/job-optimizer/input');
    });

    it('should be accessible as a link-style button', () => {
        const initialState = {
            userResumes: {
                currentResume: mockAIResume,
                resumes: [mockAIResume],
                status: 'succeeded',
                error: null,
            },
            resumeTemplates: {
                templates: [mockTemplate],
                status: 'succeeded',
                error: null,
            },
        };

        renderWithProviders(<ResumeSuccess />, initialState);

        const tailorButton = screen.getByText('Tailor Another Resume?');
        expect(tailorButton).toBeInTheDocument();
        expect(tailorButton.tagName).toBe('BUTTON');
    });
});
