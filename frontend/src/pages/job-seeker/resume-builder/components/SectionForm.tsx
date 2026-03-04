import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
    updatePersonalInfo,
    updateSummary,
    selectPersonalInfo,
    selectSummary,
    type PersonalInfo,
} from '../../../../store/slices/resume-builder/editorSlice';
import { useAuth } from '@clerk/clerk-react';

export type SectionType = 'personalInfo' | 'summary';

interface SectionFormProps {
    sectionType: SectionType;
    defaultOpen?: boolean;
}

// Styles
const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    fontSize: '14px',
    color: '#1f2937',
    outline: 'none',
    transition: 'border-color 0.15s ease',
    background: '#fafafa',
    boxSizing: 'border-box' as const,
};

const twoColStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px',
};

// Field Label Component
const FieldLabel: React.FC<{ label: string; required?: boolean }> = ({ label, required }) => (
    <label style={{
        display: 'block',
        fontSize: '12px',
        fontWeight: 500,
        color: '#6b7280',
        marginBottom: '4px',
        marginTop: '12px',
    }}>
        {label}{required && <span style={{ color: '#ef4444' }}>*</span>}
    </label>
);

// Collapsible Section Wrapper
interface CollapsibleSectionProps {
    title: string;
    icon: React.ReactNode;
    defaultOpen?: boolean;
    children: React.ReactNode;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
    title,
    icon,
    defaultOpen = true,
    children
}) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <div style={{
            border: '1px solid #e5e7eb',
            borderRadius: '12px',
            marginBottom: '16px',
            overflow: 'hidden',
            background: '#fff',
        }}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                type="button"
                style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px 20px',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '15px',
                    fontWeight: 600,
                    color: '#1f2937',
                }}
            >
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {icon}
                    {title}
                </span>
                <svg
                    width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2"
                    style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                    }}
                >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
            </button>
            {isOpen && (
                <div style={{ padding: '0 20px 20px', borderTop: '1px solid #f3f4f6' }}>
                    {children}
                </div>
            )}
        </div>
    );
};

// Personal Information Icon
const PersonalInfoIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
);

// Summary Icon
const SummaryIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
);

// Personal Information Form Content
const PersonalInfoForm: React.FC = () => {
    const dispatch = useDispatch();
    const personalInfo = useSelector(selectPersonalInfo);

    const handleChange = (field: keyof PersonalInfo, value: string) => {
        dispatch(updatePersonalInfo({ [field]: value }));
    };

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
        e.target.style.borderColor = '#10B981';
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
        e.target.style.borderColor = '#e5e7eb';
    };

    return (
        <>
            <div style={twoColStyle}>
                <div>
                    <FieldLabel label="First Name" required />
                    <input
                        type="text"
                        value={personalInfo.first_name}
                        onChange={(e) => handleChange('first_name', e.target.value)}
                        placeholder="Enter first name"
                        style={inputStyle}
                        onFocus={handleFocus}
                        onBlur={handleBlur}
                    />
                </div>
                <div>
                    <FieldLabel label="Last Name" required />
                    <input
                        type="text"
                        value={personalInfo.last_name}
                        onChange={(e) => handleChange('last_name', e.target.value)}
                        placeholder="Enter last name"
                        style={inputStyle}
                        onFocus={handleFocus}
                        onBlur={handleBlur}
                    />
                </div>
            </div>

            <FieldLabel label="Headline" />
            <input
                type="text"
                value={personalInfo.headline}
                onChange={(e) => handleChange('headline', e.target.value)}
                placeholder="e.g. Senior Software Engineer"
                style={inputStyle}
                onFocus={handleFocus}
                onBlur={handleBlur}
            />

            <FieldLabel label="Phone Number" />
            <input
                type="text"
                value={personalInfo.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="Enter phone number"
                style={inputStyle}
                onFocus={handleFocus}
                onBlur={handleBlur}
            />

            <FieldLabel label="Email" />
            <input
                type="email"
                value={personalInfo.email}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="your@email.com"
                style={inputStyle}
                onFocus={handleFocus}
                onBlur={handleBlur}
            />

            <div style={twoColStyle}>
                <div>
                    <FieldLabel label="LinkedIn URL" />
                    <input
                        type="text"
                        value={personalInfo.linkedin}
                        onChange={(e) => handleChange('linkedin', e.target.value)}
                        placeholder="www.linkedin.com/in/yourprofile"
                        style={inputStyle}
                        onFocus={handleFocus}
                        onBlur={handleBlur}
                    />
                </div>
                <div>
                    <FieldLabel label="Website" />
                    <input
                        type="text"
                        value={personalInfo.website}
                        onChange={(e) => handleChange('website', e.target.value)}
                        placeholder="https://yourwebsite.com"
                        style={inputStyle}
                        onFocus={handleFocus}
                        onBlur={handleBlur}
                    />
                </div>
            </div>

            <FieldLabel label="Address" />
            <div style={{ position: 'relative' }}>
                <span style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#9ca3af',
                    fontSize: '14px',
                }}>📍</span>
                <input
                    type="text"
                    value={personalInfo.address}
                    onChange={(e) => handleChange('address', e.target.value)}
                    placeholder="City, Country"
                    style={{ ...inputStyle, paddingLeft: '32px' }}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                />
            </div>
        </>
    );
};

// Summary Form Content
const SummaryForm: React.FC = () => {
    const dispatch = useDispatch();
    const summary = useSelector(selectSummary);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { getToken } = useAuth();

    console.log('SummaryForm - Current summary from Redux:', {
        summary,
        summaryType: typeof summary,
        summaryLength: summary?.length,
    });

    const handleChange = (value: string) => {
        console.log('SummaryForm - handleChange called with:', value);
        dispatch(updateSummary(value));
    };

    const handleFocus = (e: React.FocusEvent<HTMLTextAreaElement>) => {
        e.target.style.borderColor = '#10B981';
    };

    const handleBlur = (e: React.FocusEvent<HTMLTextAreaElement>) => {
        e.target.style.borderColor = '#e5e7eb';
    };

    const handleAIMagic = async () => {
        console.log('=== AI Magic Button Clicked ===');
        console.log('Summary value:', summary);
        console.log('Summary type:', typeof summary);
        console.log('Summary length:', summary?.length);
        console.log('Summary trimmed:', summary?.trim());
        console.log('Summary trimmed length:', summary?.trim().length);
        console.log('Validation check:', !summary || summary.trim().length === 0);

        // More lenient validation - check if summary exists and has content
        const summaryText = summary || '';
        const trimmedSummary = summaryText.trim();

        console.log('Trimmed summary for validation:', trimmedSummary);
        console.log('Will proceed:', trimmedSummary.length > 0);

        if (trimmedSummary.length === 0) {
            console.log('Validation failed - no text');
            setError('Please enter some text first');
            setTimeout(() => setError(null), 3000);
            return;
        }

        console.log('Validation passed - proceeding with AI generation');

        setIsGenerating(true);
        setError(null);

        try {
            // Get auth token from Clerk using the hook
            const clerkToken = await getToken();
            console.log('Clerk token obtained:', !!clerkToken);

            if (!clerkToken) {
                throw new Error('Authentication required');
            }

            // Call AI endpoint
            const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
            const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

            console.log('Calling API:', `${API_URL}/resume-builder/ai/improve-summary`);
            console.log('Request body:', { summary });

            const response = await fetch(`${API_URL}/resume-builder/ai/improve-summary`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${clerkToken}`,
                },
                body: JSON.stringify({ summary }),
            });

            console.log('Response status:', response.status);

            if (!response.ok) {
                const errorData = await response.json();
                console.error('API error:', errorData);
                throw new Error(errorData.message || 'Failed to generate summary');
            }

            const data = await response.json();
            console.log('API response:', data);

            if (data.success && data.data?.improved_summary) {
                dispatch(updateSummary(data.data.improved_summary));
            } else {
                throw new Error('Invalid response from server');
            }
        } catch (err: any) {
            console.error('AI generation error:', err);
            setError(err.message || 'Failed to improve summary');
            setTimeout(() => setError(null), 5000);
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div style={{ marginTop: '12px' }}>
            {/* AI Magic Button */}
            <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                    type="button"
                    onClick={handleAIMagic}
                    disabled={isGenerating}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '8px 16px',
                        background: isGenerating ? '#d1d5db' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        color: 'white',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: 600,
                        cursor: isGenerating ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s ease',
                        boxShadow: isGenerating ? 'none' : '0 2px 8px rgba(102, 126, 234, 0.3)',
                    }}
                    onMouseEnter={(e) => {
                        if (!isGenerating) {
                            (e.target as HTMLElement).style.transform = 'translateY(-1px)';
                            (e.target as HTMLElement).style.boxShadow = '0 4px 12px rgba(102, 126, 234, 0.4)';
                        }
                    }}
                    onMouseLeave={(e) => {
                        if (!isGenerating) {
                            (e.target as HTMLElement).style.transform = 'translateY(0)';
                            (e.target as HTMLElement).style.boxShadow = '0 2px 8px rgba(102, 126, 234, 0.3)';
                        }
                    }}
                >
                    {isGenerating ? (
                        <>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            <span>Improving...</span>
                        </>
                    ) : (
                        <>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                            </svg>
                            <span>✨ AI Magic</span>
                        </>
                    )}
                </button>
            </div>

            {/* Error Message */}
            {error && (
                <div style={{
                    marginBottom: '12px',
                    padding: '10px 12px',
                    background: '#fee2e2',
                    border: '1px solid #fecaca',
                    borderRadius: '8px',
                    fontSize: '13px',
                    color: '#dc2626',
                }}>
                    {error}
                </div>
            )}

            <textarea
                value={summary}
                onChange={(e) => handleChange(e.target.value)}
                rows={6}
                style={{
                    ...inputStyle,
                    resize: 'vertical',
                    minHeight: '120px',
                    lineHeight: '1.7',
                }}
                placeholder="Write a brief professional summary highlighting your key skills, experience, and career objectives..."
                onFocus={handleFocus}
                onBlur={handleBlur}
            />

            {/* Spin animation */}
            <style>
                {`
                    @keyframes spin {
                        from { transform: rotate(0deg); }
                        to { transform: rotate(360deg); }
                    }
                `}
            </style>
        </div>
    );
};

// Main SectionForm Component
const SectionForm: React.FC<SectionFormProps> = ({ sectionType, defaultOpen = true }) => {
    if (sectionType === 'personalInfo') {
        return (
            <CollapsibleSection
                title="Personal Information"
                icon={<PersonalInfoIcon />}
                defaultOpen={defaultOpen}
            >
                <PersonalInfoForm />
            </CollapsibleSection>
        );
    }

    if (sectionType === 'summary') {
        return (
            <CollapsibleSection
                title="Summary"
                icon={<SummaryIcon />}
                defaultOpen={defaultOpen}
            >
                <SummaryForm />
            </CollapsibleSection>
        );
    }

    return null;
};

export default SectionForm;
