import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import * as fc from 'fast-check';
import ReferralRequestPage from './ReferralRequestPage';
import { ToastProvider } from '../../context/ToastContext';

// Mock Clerk
const mockUseAuth = vi.fn();
const mockUseUser = vi.fn();

vi.mock('@clerk/clerk-react', () => ({
  useAuth: () => mockUseAuth(),
  useUser: () => mockUseUser(),
  SignedOut: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SignedIn: ({ children }: { children: React.ReactNode }) => null,
  UserButton: () => null,
}));

// Mock navigation
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock API
vi.mock('../../services/referralRequestApi', () => ({
  createReferralRequest: vi.fn(),
}));

// Mock Cloudinary upload
vi.mock('../../utils/cloudinaryUpload', () => ({
  uploadFileToCloudinary: vi.fn(),
}));

// Mock LocationInput component
vi.mock('../../components/job-seeker/common/LocationInput', () => ({
  default: ({ value, onChange, placeholder }: any) => (
    <input
      data-testid="location-input"
      value={value}
      onChange={(e) => onChange(e.target.value, {})}
      placeholder={placeholder}
    />
  ),
}));

const renderWithProviders = (component: React.ReactElement) => {
  return render(
    <BrowserRouter>
      <ToastProvider>{component}</ToastProvider>
    </BrowserRouter>
  );
};

describe('ReferralRequestPage - Bug Condition Exploration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    
    // Mock Clerk hooks - unauthenticated user
    mockUseAuth.mockReturnValue({
      isSignedIn: false,
      getToken: vi.fn(),
    });
    mockUseUser.mockReturnValue({
      user: null,
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  /**
   * **Validates: Requirements 1.2, 1.3, 1.4**
   * 
   * Property 1: Bug Condition - Form Data Loss on Unauthenticated Submission
   * 
   * This test verifies the BUG EXISTS on unfixed code:
   * - When an unauthenticated user fills out the form and submits
   * - The system redirects to login but does NOT persist form data in localStorage
   * - This test is EXPECTED TO FAIL on unfixed code (proving the bug exists)
   * - When the fix is implemented, this test will PASS (proving the bug is fixed)
   */
  it('Property 1: Bug Condition - Form data should persist in localStorage on unauthenticated submission', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate valid form data with realistic constraints
        fc.record({
          name: fc.string({ minLength: 3, maxLength: 50 }).filter(s => /^[a-zA-Z\s]+$/.test(s.trim()) && s.trim().length > 0),
          email: fc.emailAddress(),
          mobile: fc.string({ minLength: 10, maxLength: 15 }).filter(s => /^[\d\s\-\+\(\)]+$/.test(s)),
          position: fc.string({ minLength: 3, maxLength: 50 }).filter(s => /^[a-zA-Z\s]+$/.test(s.trim()) && s.trim().length > 0),
        }),
        async (formData) => {
          // Arrange: Render the page for an unauthenticated user
          renderWithProviders(<ReferralRequestPage />);

          const user = userEvent.setup();

          // Act: Fill out the form with valid data
          const nameInput = screen.getByPlaceholderText(/your full name/i);
          const emailInput = screen.getByPlaceholderText(/you@example.com/i);
          const mobileInput = screen.getByPlaceholderText(/\+1 555 000 0000/i);
          const positionInput = screen.getByPlaceholderText(/senior backend engineer/i);
          const termsCheckbox = screen.getByRole('checkbox', { name: /i confirm the details/i });

          await user.clear(nameInput);
          await user.type(nameInput, formData.name);
          
          await user.clear(emailInput);
          await user.type(emailInput, formData.email);
          
          await user.clear(mobileInput);
          await user.type(mobileInput, formData.mobile);
          
          await user.clear(positionInput);
          await user.type(positionInput, formData.position);

          // Create a mock resume file
          const file = new File(['resume content'], 'resume.pdf', { type: 'application/pdf' });
          const fileInput = document.querySelector('input[type="file"]');
          if (fileInput) {
            await user.upload(fileInput as HTMLElement, file);
          }

          await user.click(termsCheckbox);

          // Act: Submit the form
          const submitButton = screen.getByRole('button', { name: /submit referral request/i });
          await user.click(submitButton);

          // Wait for navigation to be called
          await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalled();
          });

          // Assert: Check that form data is stored in localStorage
          // This is the EXPECTED BEHAVIOR that should happen after the fix
          const storedData = localStorage.getItem('pendingReferralRequest');
          
          // BUG CONDITION: On unfixed code, this will be null (test will FAIL)
          // EXPECTED BEHAVIOR: After fix, this should contain the form data (test will PASS)
          expect(storedData).not.toBeNull();
          
          if (storedData) {
            const parsedData = JSON.parse(storedData);
            
            // Verify the stored data contains the form fields
            expect(parsedData.formState).toBeDefined();
            expect(parsedData.formState.name).toBe(formData.name);
            expect(parsedData.formState.email).toBe(formData.email);
            expect(parsedData.formState.mobile_no).toBe(formData.mobile);
            expect(parsedData.formState.appling_position).toBe(formData.position);
            expect(parsedData.timestamp).toBeDefined();
          }

          // Assert: Verify user is redirected to login
          expect(mockNavigate).toHaveBeenCalledWith(
            expect.stringContaining('/login?redirect=')
          );
        }
      ),
      {
        numRuns: 2, // Run 2 test cases to explore the bug condition (reduced for faster execution)
        endOnFailure: true, // Stop on first failure to document the counterexample
      }
    );
  });

  /**
   * Concrete test case for the specific bug scenario described in requirements
   */
  it('Bug Condition - Concrete case: Complete form with resume is lost on unauthenticated submission', async () => {
    // Arrange
    renderWithProviders(<ReferralRequestPage />);
    const user = userEvent.setup();

    // Fill out a complete form
    await user.type(screen.getByPlaceholderText(/your full name/i), 'John Doe');
    await user.type(screen.getByPlaceholderText(/you@example.com/i), 'john@example.com');
    await user.type(screen.getByPlaceholderText(/\+1 555 000 0000/i), '+1234567890');
    await user.type(screen.getByPlaceholderText(/senior backend engineer/i), 'Senior Software Engineer');

    // Upload resume
    const file = new File(['resume content'], 'john-resume.pdf', { type: 'application/pdf' });
    const fileInput = document.querySelector('input[type="file"]');
    if (fileInput) {
      await user.upload(fileInput as HTMLElement, file);
    }

    // Add skills
    const skillInput = screen.getByPlaceholderText(/node\.js/i);
    await user.type(skillInput, 'TypeScript');
    await user.click(screen.getByRole('button', { name: /add skill/i }));

    // Agree to terms
    await user.click(screen.getByRole('checkbox', { name: /i confirm the details/i }));

    // Act: Submit
    await user.click(screen.getByRole('button', { name: /submit referral request/i }));

    // Wait for navigation
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalled();
    });

    // Assert: localStorage should contain the form data (EXPECTED BEHAVIOR)
    const storedData = localStorage.getItem('pendingReferralRequest');
    
    // BUG: On unfixed code, storedData will be null
    expect(storedData).not.toBeNull();
    
    if (storedData) {
      const parsedData = JSON.parse(storedData);
      expect(parsedData.formState.name).toBe('John Doe');
      expect(parsedData.formState.email).toBe('john@example.com');
      expect(parsedData.skills).toHaveLength(1);
      expect(parsedData.skills[0].skill).toBe('TypeScript');
    }
  });
});
