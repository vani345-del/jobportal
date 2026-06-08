import React, { useState } from 'react';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';

interface EditorPanelProps {
    content: Record<string, string>;
    onContentChange: (field: string, value: string) => void;
    saveStatus: string;
    onAIMagicClick?: () => void;
    isAIMagicLoading?: boolean;
}

interface SectionProps {
    title: string;
    icon: React.ReactNode;
    defaultOpen?: boolean;
    children: React.ReactNode;
}

const CollapsibleSection: React.FC<SectionProps> = ({ title, icon, defaultOpen = true, children }) => {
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

export const EditorPanel: React.FC<EditorPanelProps> = ({
    content,
    onContentChange,
    saveStatus: _saveStatus,
    onAIMagicClick,
    isAIMagicLoading = false,
}) => {
    const getCombinedText = (p1?: string, p2?: string, p3?: string, p4?: string) => {
        const arr = [p1 || '', p2 || '', p3 || '', p4 || ''];
        while (arr.length > 0 && arr[arr.length - 1] === '') {
            arr.pop();
        }
        return arr.join('\n\n');
    };

    const [summaryText, setSummaryText] = React.useState(() => {
        return getCombinedText(
            content.opening_paragraph,
            content.body_paragraph_1,
            content.body_paragraph_2,
            content.closing_paragraph
        );
    });

    React.useEffect(() => {
        const externalText = getCombinedText(
            content.opening_paragraph,
            content.body_paragraph_1,
            content.body_paragraph_2,
            content.closing_paragraph
        );
        
        const paragraphs = summaryText.split('\n\n');
        const localTextFiltered = getCombinedText(
            paragraphs[0],
            paragraphs[1],
            paragraphs[2],
            paragraphs.slice(3).join('\n\n')
        );

        if (externalText !== localTextFiltered) {
            setSummaryText(externalText);
        }
    }, [content.opening_paragraph, content.body_paragraph_1, content.body_paragraph_2, content.closing_paragraph, summaryText]);

    const handleSummaryChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const val = e.target.value;
        setSummaryText(val);
        const paragraphs = val.split('\n\n');
        onContentChange('opening_paragraph', paragraphs[0] || '');
        onContentChange('body_paragraph_1', paragraphs[1] || '');
        onContentChange('body_paragraph_2', paragraphs[2] || '');
        onContentChange('closing_paragraph', paragraphs.slice(3).join('\n\n') || '');
    };

    return (
        <div
            className="editor-panel-container"
            style={{
                height: '100%',
                overflowY: 'auto',
                padding: '24px',
                background: '#ffffff',
            }}
        >
            <style>
                {`
                    @media (max-width: 767px) {
                        .editor-panel-container {
                            padding: 16px !important;
                        }
                    }
                `}
            </style>
            {/* Personal Information */}
            <CollapsibleSection
                title="Personal Information"
                icon={
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                }
            >
                <div style={twoColStyle}>
                    <div>
                        <FieldLabel label="First Name" required />
                        <input
                            type="text"
                            value={content.first_name || ''}
                            onChange={(e) => onContentChange('first_name', e.target.value)}
                            placeholder="Enter first name"
                            style={inputStyle}
                            onFocus={(e) => e.target.style.borderColor = '#10B981'}
                            onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                        />
                    </div>
                    <div>
                        <FieldLabel label="Last Name" required />
                        <input
                            type="text"
                            value={content.last_name || ''}
                            onChange={(e) => onContentChange('last_name', e.target.value)}
                            placeholder="Enter last name"
                            style={inputStyle}
                            onFocus={(e) => e.target.style.borderColor = '#10B981'}
                            onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                        />
                    </div>
                </div>

                <FieldLabel label="Headline" />
                <input
                    type="text"
                    value={content.job_title || ''}
                    onChange={(e) => onContentChange('job_title', e.target.value)}
                    placeholder="e.g. Senior Software Engineer"
                    style={inputStyle}
                    onFocus={(e) => e.target.style.borderColor = '#10B981'}
                    onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                />

                <FieldLabel label="Phone Number" />
                <div className="phone-input-redesign" style={{ marginTop: '2px' }}>
                    <PhoneInput
                        country={'us'}
                        value={(content.phone || '').replace(/^\+/, '')}
                        onChange={(phone) => onContentChange('phone', phone ? `+${phone}` : '')}
                        containerClass="!w-full"
                        inputClass="!w-full !rounded-xl !border !border-gray-200 !bg-white !py-3 !text-[14px] !font-medium !placeholder-gray-400 focus:!border-[#10B981] focus:!outline-none !h-auto !pl-12"
                        buttonClass="!rounded-l-xl !border-gray-200 !bg-transparent hover:!bg-transparent"
                        dropdownClass="!shadow-lg !rounded-xl !border-gray-200"
                        enableSearch={true}
                        inputProps={{
                            name: 'phone',
                            required: false,
                            autoComplete: 'tel',
                        }}
                    />
                </div>

                <FieldLabel label="Email" />
                <input
                    type="email"
                    value={content.email || ''}
                    onChange={(e) => onContentChange('email', e.target.value)}
                    placeholder="your@email.com"
                    style={inputStyle}
                    onFocus={(e) => e.target.style.borderColor = '#10B981'}
                    onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                />

                <div style={twoColStyle}>
                    <div>
                        <FieldLabel label="LinkedIn URL" />
                        <input
                            type="text"
                            value={content.linkedin || ''}
                            onChange={(e) => onContentChange('linkedin', e.target.value)}
                            placeholder="www.linkedin.com"
                            style={inputStyle}
                            onFocus={(e) => e.target.style.borderColor = '#10B981'}
                            onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                        />
                    </div>
                    <div>
                        <FieldLabel label="website/other profile URL" />
                        <input
                            type="text"
                            value={content.website || ''}
                            onChange={(e) => onContentChange('website', e.target.value)}
                            placeholder="https://"
                            style={inputStyle}
                            onFocus={(e) => e.target.style.borderColor = '#10B981'}
                            onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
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
                        value={content.address || ''}
                        onChange={(e) => onContentChange('address', e.target.value)}
                        placeholder="City, Country"
                        style={{ ...inputStyle, paddingLeft: '32px' }}
                        onFocus={(e) => e.target.style.borderColor = '#10B981'}
                        onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                    />
                </div>

                <FieldLabel label="Date" />
                <input
                    type="text"
                    value={content.date || ''}
                    onChange={(e) => onContentChange('date', e.target.value)}
                    placeholder="e.g. March 23, 2026"
                    style={inputStyle}
                    onFocus={(e) => e.target.style.borderColor = '#10B981'}
                    onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                />
            </CollapsibleSection>

            {/* Company Details */}
            <CollapsibleSection
                title="Company Details"
                icon={
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                }
            >
                <div style={twoColStyle}>
                    <div>
                        <FieldLabel label="Hiring Manager First Name" />
                        <input
                            type="text"
                            value={content.hiring_manager_first || ''}
                            onChange={(e) => onContentChange('hiring_manager_first', e.target.value)}
                            placeholder="e.g. Katherine"
                            style={inputStyle}
                            onFocus={(e) => e.target.style.borderColor = '#10B981'}
                            onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                        />
                    </div>
                    <div>
                        <FieldLabel label="Hiring Manager Last Name" />
                        <input
                            type="text"
                            value={content.hiring_manager_last || ''}
                            onChange={(e) => onContentChange('hiring_manager_last', e.target.value)}
                            placeholder="e.g. Bloomstein"
                            style={inputStyle}
                            onFocus={(e) => e.target.style.borderColor = '#10B981'}
                            onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                        />
                    </div>
                </div>

                <FieldLabel label="Hiring Manager Title / Position" />
                <input
                    type="text"
                    value={content.hiring_manager_title || ''}
                    onChange={(e) => onContentChange('hiring_manager_title', e.target.value)}
                    placeholder="e.g. Head of Marketing"
                    style={inputStyle}
                    onFocus={(e) => e.target.style.borderColor = '#10B981'}
                    onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                />

                <FieldLabel label="Company Name" />
                <input
                    type="text"
                    value={content.company_name || ''}
                    onChange={(e) => onContentChange('company_name', e.target.value)}
                    placeholder="Company name"
                    style={inputStyle}
                    onFocus={(e) => e.target.style.borderColor = '#10B981'}
                    onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                />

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
                        value={content.company_address || ''}
                        onChange={(e) => onContentChange('company_address', e.target.value)}
                        placeholder="Company address"
                        style={{ ...inputStyle, paddingLeft: '32px' }}
                        onFocus={(e) => e.target.style.borderColor = '#10B981'}
                        onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                    />
                </div>
            </CollapsibleSection>

            {/* Summary Details */}
            <CollapsibleSection
                title="Summary Details"
                icon={
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                }
            >
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '12px', marginBottom: '8px' }}>
                    <button
                        type="button"
                        onClick={onAIMagicClick}
                        disabled={isAIMagicLoading}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '8px 16px',
                            background: isAIMagicLoading ? '#d1d5db' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontSize: '13px',
                            fontWeight: 600,
                            cursor: isAIMagicLoading ? 'not-allowed' : 'pointer',
                            transition: 'all 0.2s ease',
                            boxShadow: isAIMagicLoading ? 'none' : '0 2px 8px rgba(102, 126, 234, 0.3)',
                        }}
                        onMouseEnter={(e) => {
                            if (!isAIMagicLoading) {
                                (e.currentTarget as HTMLElement).style.transform = 'translateY(-1px)';
                                (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 12px rgba(102, 126, 234, 0.4)';
                            }
                        }}
                        onMouseLeave={(e) => {
                            if (!isAIMagicLoading) {
                                (e.currentTarget as HTMLElement).style.transform = 'translateY(0)';
                                (e.currentTarget as HTMLElement).style.boxShadow = '0 2px 8px rgba(102, 126, 234, 0.3)';
                            }
                        }}
                    >
                        {isAIMagicLoading ? (
                            <>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                                <span>Refreshing...</span>
                            </>
                        ) : (
                            <>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                                </svg>
                                <span>AI Magic</span>
                            </>
                        )}
                    </button>
                </div>

                <div style={{ marginTop: '12px' }}>
                    <textarea
                        value={summaryText}
                        onChange={handleSummaryChange}
                        rows={12}
                        style={{
                            ...inputStyle,
                            resize: 'vertical',
                            minHeight: '200px',
                            lineHeight: '1.7',
                        }}
                        placeholder="Your cover letter content..."
                        onFocus={(e) => e.target.style.borderColor = '#10B981'}
                        onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                    />
                </div>
            </CollapsibleSection>

            {/* Tip */}
            <div style={{
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                borderRadius: '10px',
                padding: '12px 16px',
                marginTop: '8px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
            }}>
                <span style={{ fontSize: '14px' }}>💡</span>
                <p style={{ fontSize: '13px', color: '#065f46', margin: 0, lineHeight: 1.5 }}>
                    <strong>Tip:</strong> Your changes are saved automatically and the preview updates in real-time as you type.
                </p>
            </div>
        </div>
    );
};
