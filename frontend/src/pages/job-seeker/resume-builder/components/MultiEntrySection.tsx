import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
    addExperience,
    updateExperience,
    removeExperience,
    selectExperiences,
    addEducation,
    updateEducation,
    removeEducation,
    selectEducations,
    addSkill,
    updateSkill,
    removeSkill,
    selectSkills,
    addProject,
    updateProject,
    removeProject,
    selectProjects,
    addCertification,
    updateCertification,
    removeCertification,
    selectCertifications,
    addPublication,
    updatePublication,
    removePublication,
    selectPublications,
    type Experience,
    type Education,
    type StructuredSkill,
    type Project,
    type Certification,
    type Publication,
} from '../../../../store/slices/resume-builder/editorSlice';
import { useAuth } from '@clerk/clerk-react';
import { getApiUrl, API_ENDPOINTS } from '../../../../config/api';
import { Search } from 'lucide-react';

declare global {
    interface Window {
        Clerk?: {
            session?: {
                getToken: () => Promise<string | null>;
            };
        };
    }
}

// Section types supported by this component
export type MultiEntrySectionType = 'experience' | 'education' | 'skills' | 'projects' | 'certifications' | 'publications';

// Field configuration for dynamic form rendering
interface FieldConfig {
    name: string;
    label: string;
    type: 'text' | 'textarea' | 'date' | 'checkbox' | 'url';
    placeholder?: string;
    required?: boolean;
    gridColumn?: 'full' | 'half';
}

interface MultiEntrySectionProps {
    sectionType: MultiEntrySectionType;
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

// Section Icons
const ExperienceIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
);

const EducationIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
    </svg>
);

const SkillsIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
    </svg>
);

const ProjectsIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
    </svg>
);

const CertificationsIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
    </svg>
);

const PublicationsIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
    </svg>
);

// Field schemas for each section type
const experienceFields: FieldConfig[] = [
    { name: 'company', label: 'Company', type: 'text', placeholder: 'Company name', required: true, gridColumn: 'half' },
    { name: 'role', label: 'Role', type: 'text', placeholder: 'Job title', required: true, gridColumn: 'half' },
    { name: 'start_date', label: 'Start Date', type: 'date', gridColumn: 'half' },
    { name: 'end_date', label: 'End Date', type: 'date', gridColumn: 'half' },
    { name: 'is_current', label: 'I currently work here', type: 'checkbox', gridColumn: 'full' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'Describe your responsibilities and achievements...', gridColumn: 'full' },
];

const educationFields: FieldConfig[] = [
    { name: 'institution', label: 'Institution', type: 'text', placeholder: 'University or school name', required: true, gridColumn: 'full' },
    { name: 'degree', label: 'Degree', type: 'text', placeholder: 'e.g. Bachelor of Science', required: true, gridColumn: 'half' },
    { name: 'field_of_study', label: 'Field of Study', type: 'text', placeholder: 'e.g. Computer Science', gridColumn: 'half' },
    { name: 'start_date', label: 'Start Date', type: 'date', gridColumn: 'half' },
    { name: 'end_date', label: 'End Date', type: 'date', gridColumn: 'half' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'Additional details, achievements, GPA...', gridColumn: 'full' },
];

const projectFields: FieldConfig[] = [
    { name: 'name', label: 'Project Name', type: 'text', placeholder: 'Project name', required: true, gridColumn: 'full' },
    { name: 'url', label: 'Project URL', type: 'url', placeholder: 'https://...', gridColumn: 'full' },
    { name: 'start_date', label: 'Start Date', type: 'date', gridColumn: 'half' },
    { name: 'end_date', label: 'End Date', type: 'date', gridColumn: 'half' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'Describe the project, technologies used, your role...', gridColumn: 'full' },
];

const certificationFields: FieldConfig[] = [
    { name: 'name', label: 'Certification Name', type: 'text', placeholder: 'Certification name', required: true, gridColumn: 'full' },
    { name: 'issuer', label: 'Issuing Organization', type: 'text', placeholder: 'e.g. AWS, Google, Microsoft', required: true, gridColumn: 'full' },
    { name: 'issue_date', label: 'Issue Date', type: 'date', gridColumn: 'half' },
    { name: 'expiry_date', label: 'Expiry Date', type: 'date', gridColumn: 'half' },
    { name: 'credential_id', label: 'Credential ID', type: 'text', placeholder: 'Credential ID', gridColumn: 'half' },
    { name: 'credential_url', label: 'Credential URL', type: 'url', placeholder: 'https://...', gridColumn: 'half' },
];

const publicationFields: FieldConfig[] = [
    { name: 'title', label: 'Title', type: 'text', placeholder: 'Publication title', required: true, gridColumn: 'full' },
    { name: 'publisher', label: 'Publisher / Journal', type: 'text', placeholder: 'e.g. IEEE, Nature, Medium', gridColumn: 'half' },
    { name: 'publication_date', label: 'Publication Date', type: 'date', gridColumn: 'half' },
    { name: 'url', label: 'URL', type: 'url', placeholder: 'https://...', gridColumn: 'full' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'Brief summary of the publication...', gridColumn: 'full' },
];


// Section configuration
const sectionConfig: Record<MultiEntrySectionType, {
    title: string;
    icon: React.ReactNode;
    fields: FieldConfig[];
    emptyEntry: Record<string, unknown>;
    getEntryTitle: (entry: Record<string, unknown>, index: number) => string;
}> = {
    experience: {
        title: 'Work Experience',
        icon: <ExperienceIcon />,
        fields: experienceFields,
        emptyEntry: { company: '', role: '', start_date: '', end_date: '', is_current: false, description: '' },
        getEntryTitle: (entry, index) => (entry.company as string) || (entry.role as string) || `Experience ${index + 1}`,
    },
    education: {
        title: 'Education',
        icon: <EducationIcon />,
        fields: educationFields,
        emptyEntry: { institution: '', degree: '', field_of_study: '', start_date: '', end_date: '', description: '' },
        getEntryTitle: (entry, index) => (entry.institution as string) || (entry.degree as string) || `Education ${index + 1}`,
    },
    skills: {
        title: 'Skills',
        icon: <SkillsIcon />,
        fields: [],
        emptyEntry: {},
        getEntryTitle: () => '',
    },
    projects: {
        title: 'Projects',
        icon: <ProjectsIcon />,
        fields: projectFields,
        emptyEntry: { name: '', description: '', url: '', start_date: '', end_date: '' },
        getEntryTitle: (entry, index) => (entry.name as string) || `Project ${index + 1}`,
    },
    certifications: {
        title: 'Certifications',
        icon: <CertificationsIcon />,
        fields: certificationFields,
        emptyEntry: { name: '', issuer: '', issue_date: '', expiry_date: '', credential_id: '', credential_url: '' },
        getEntryTitle: (entry, index) => (entry.name as string) || `Certification ${index + 1}`,
    },
    publications: {
        title: 'Publications',
        icon: <PublicationsIcon />,
        fields: publicationFields,
        emptyEntry: { title: '', publisher: '', publication_date: '', url: '', description: '' },
        getEntryTitle: (entry, index) => (entry.title as string) || `Publication ${index + 1}`,
    },
};

// Collapsible Section Wrapper
interface CollapsibleSectionProps {
    title: string;
    icon: React.ReactNode;
    defaultOpen?: boolean;
    children: React.ReactNode;
    onAdd?: () => void;
    addButtonText?: string;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
    title,
    icon,
    defaultOpen = true,
    children,
    onAdd,
    addButtonText = 'Add',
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
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: isOpen ? '1px solid #f3f4f6' : 'none',
            }}>
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    type="button"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '15px',
                        fontWeight: 600,
                        color: '#1f2937',
                        padding: 0,
                    }}
                >
                    {icon}
                    {title}
                    <svg
                        width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2"
                        style={{
                            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                            transition: 'transform 0.2s ease',
                            marginLeft: '4px',
                        }}
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                </button>
                {onAdd && (
                    <button
                        onClick={() => {
                            onAdd();
                            setIsOpen(true);
                        }}
                        type="button"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '6px 12px',
                            background: '#10B981',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '6px',
                            fontSize: '13px',
                            fontWeight: 500,
                            cursor: 'pointer',
                            transition: 'background 0.15s ease',
                        }}
                        onMouseOver={(e) => (e.currentTarget.style.background = '#059669')}
                        onMouseOut={(e) => (e.currentTarget.style.background = '#10B981')}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                        </svg>
                        {addButtonText}
                    </button>
                )}
            </div>
            {isOpen && (
                <div style={{ padding: '16px 20px' }}>
                    {children}
                </div>
            )}
        </div>
    );
};


// Collapsible Entry Item
interface EntryItemProps {
    title: string;
    index: number;
    defaultExpanded?: boolean;
    onRemove: () => void;
    children: React.ReactNode;
}

const EntryItem: React.FC<EntryItemProps> = ({
    title,
    index,
    defaultExpanded = true,
    onRemove,
    children,
}) => {
    const [isExpanded, setIsExpanded] = useState(defaultExpanded);

    return (
        <div style={{
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            marginBottom: '12px',
            overflow: 'hidden',
            background: '#fafafa',
        }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                background: '#f9fafb',
                borderBottom: isExpanded ? '1px solid #e5e7eb' : 'none',
            }}>
                <button
                    onClick={() => setIsExpanded(!isExpanded)}
                    type="button"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: 500,
                        color: '#374151',
                        padding: 0,
                    }}
                >
                    <span style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '24px',
                        height: '24px',
                        background: '#10B981',
                        color: '#fff',
                        borderRadius: '50%',
                        fontSize: '12px',
                        fontWeight: 600,
                    }}>
                        {index + 1}
                    </span>
                    {title}
                    <svg
                        width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2"
                        style={{
                            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                            transition: 'transform 0.2s ease',
                        }}
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                </button>
                <button
                    onClick={onRemove}
                    type="button"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '28px',
                        height: '28px',
                        background: 'transparent',
                        border: '1px solid #e5e7eb',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        color: '#6b7280',
                        transition: 'all 0.15s ease',
                    }}
                    onMouseOver={(e) => {
                        e.currentTarget.style.background = '#fef2f2';
                        e.currentTarget.style.borderColor = '#fecaca';
                        e.currentTarget.style.color = '#ef4444';
                    }}
                    onMouseOut={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.borderColor = '#e5e7eb';
                        e.currentTarget.style.color = '#6b7280';
                    }}
                    title="Remove entry"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                </button>
            </div>
            {isExpanded && (
                <div style={{ padding: '12px 16px' }}>
                    {children}
                </div>
            )}
        </div>
    );
};


// Dynamic Field Renderer
interface DynamicFieldProps {
    field: FieldConfig;
    value: unknown;
    onChange: (value: unknown) => void;
    onAiMagic?: (fieldName: string) => void;
    isGenerating?: boolean;
}

const DynamicField: React.FC<DynamicFieldProps> = ({ field, value, onChange, onAiMagic, isGenerating }) => {
    const handleFocus = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        e.target.style.borderColor = '#10B981';
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        e.target.style.borderColor = '#e5e7eb';
    };

    if (field.type === 'checkbox') {
        return (
            <label style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '14px',
                color: '#374151',
                cursor: 'pointer',
                marginTop: '12px',
            }}>
                <input
                    type="checkbox"
                    checked={Boolean(value)}
                    onChange={(e) => onChange(e.target.checked)}
                    style={{
                        width: '16px',
                        height: '16px',
                        accentColor: '#10B981',
                    }}
                />
                {field.label}
            </label>
        );
    }

    if (field.type === 'textarea') {
        return (
            <div style={{ position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <FieldLabel label={field.label} required={field.required} />
                    {onAiMagic && field.name === 'description' && (
                        <button
                            type="button"
                            onClick={() => onAiMagic(field.name)}
                            disabled={isGenerating}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '6px 14px',
                                fontSize: '12px',
                                fontWeight: 600,
                                color: 'white',
                                background: isGenerating ? '#d1d5db' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                border: 'none',
                                borderRadius: '8px',
                                cursor: isGenerating ? 'not-allowed' : 'pointer',
                                transition: 'all 0.2s ease',
                                marginBottom: '4px',
                                boxShadow: isGenerating ? 'none' : '0 2px 8px rgba(102, 126, 234, 0.3)',
                            }}
                            onMouseEnter={(e) => {
                                if (!isGenerating) {
                                    e.currentTarget.style.transform = 'translateY(-1px)';
                                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(102, 126, 234, 0.4)';
                                }
                            }}
                            onMouseLeave={(e) => {
                                if (!isGenerating) {
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.boxShadow = '0 2px 8px rgba(102, 126, 234, 0.3)';
                                }
                            }}
                        >
                            {isGenerating ? (
                                <>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                    <span>Improving...</span>
                                </>
                            ) : (
                                <>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                                    </svg>
                                    <span>✨ AI Magic</span>
                                </>
                            )}
                        </button>
                    )}
                </div>
                <textarea
                    value={(value as string) || ''}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={field.placeholder}
                    rows={4}
                    style={{
                        ...inputStyle,
                        resize: 'vertical',
                        minHeight: '100px',
                        lineHeight: '1.6',
                    }}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    disabled={isGenerating}
                />
            </div>
        );
    }

    return (
        <>
            <FieldLabel label={field.label} required={field.required} />
            <input
                type={field.type === 'date' ? 'date' : field.type === 'url' ? 'url' : 'text'}
                value={(value as string) || ''}
                onChange={(e) => onChange(e.target.value)}
                placeholder={field.placeholder}
                style={inputStyle}
                onFocus={handleFocus}
                onBlur={handleBlur}
            />
        </>
    );
};

// Entry Form for structured sections (Experience, Education, Projects, Certifications)
interface EntryFormProps {
    fields: FieldConfig[];
    entry: Record<string, unknown>;
    index: number;
    onUpdate: (index: number, field: string, value: unknown) => void;
    onRemove: (index: number) => void;
    getEntryTitle: (entry: Record<string, unknown>, index: number) => string;
    onAiMagic?: (index: number, fieldName: string) => void;
    generatingFields?: Record<string, boolean>;
}

const EntryForm: React.FC<EntryFormProps> = ({
    fields,
    entry,
    index,
    onUpdate,
    onRemove,
    getEntryTitle,
    onAiMagic,
    generatingFields = {},
}) => {
    // Group fields by grid column
    const fullWidthFields = fields.filter(f => f.gridColumn === 'full' || !f.gridColumn);
    const halfWidthFields = fields.filter(f => f.gridColumn === 'half');

    // Render fields in order, grouping half-width fields together
    const renderFields = () => {
        const result: React.ReactNode[] = [];
        let halfWidthBuffer: FieldConfig[] = [];

        fields.forEach((field, fieldIndex) => {
            if (field.gridColumn === 'half') {
                halfWidthBuffer.push(field);
                if (halfWidthBuffer.length === 2) {
                    result.push(
                        <div key={`half-${fieldIndex}`} style={twoColStyle}>
                            {halfWidthBuffer.map((hf) => (
                                <div key={hf.name}>
                                    <DynamicField
                                        field={hf}
                                        value={entry[hf.name]}
                                        onChange={(value) => onUpdate(index, hf.name, value)}
                                        onAiMagic={onAiMagic ? (fieldName) => onAiMagic(index, fieldName) : undefined}
                                        isGenerating={generatingFields[`${index}-${hf.name}`]}
                                    />
                                </div>
                            ))}
                        </div>
                    );
                    halfWidthBuffer = [];
                }
            } else {
                // Flush any remaining half-width fields
                if (halfWidthBuffer.length > 0) {
                    result.push(
                        <div key={`half-${fieldIndex}-flush`} style={twoColStyle}>
                            {halfWidthBuffer.map((hf) => (
                                <div key={hf.name}>
                                    <DynamicField
                                        field={hf}
                                        value={entry[hf.name]}
                                        onChange={(value) => onUpdate(index, hf.name, value)}
                                        onAiMagic={onAiMagic ? (fieldName) => onAiMagic(index, fieldName) : undefined}
                                        isGenerating={generatingFields[`${index}-${hf.name}`]}
                                    />
                                </div>
                            ))}
                        </div>
                    );
                    halfWidthBuffer = [];
                }
                result.push(
                    <div key={field.name}>
                        <DynamicField
                            field={field}
                            value={entry[field.name]}
                            onChange={(value) => onUpdate(index, field.name, value)}
                            onAiMagic={onAiMagic ? (fieldName) => onAiMagic(index, fieldName) : undefined}
                            isGenerating={generatingFields[`${index}-${field.name}`]}
                        />
                    </div>
                );
            }
        });

        // Flush any remaining half-width fields at the end
        if (halfWidthBuffer.length > 0) {
            result.push(
                <div key="half-final" style={twoColStyle}>
                    {halfWidthBuffer.map((hf) => (
                        <div key={hf.name}>
                            <DynamicField
                                field={hf}
                                value={entry[hf.name]}
                                onChange={(value) => onUpdate(index, hf.name, value)}
                                onAiMagic={onAiMagic ? (fieldName) => onAiMagic(index, fieldName) : undefined}
                                isGenerating={generatingFields[`${index}-${hf.name}`]}
                            />
                        </div>
                    ))}
                </div>
            );
        }

        return result;
    };

    return (
        <EntryItem
            title={getEntryTitle(entry, index)}
            index={index}
            defaultExpanded={index === 0}
            onRemove={() => onRemove(index)}
        >
            {renderFields()}
        </EntryItem>
    );
};


// Skills Section Component (supports grouping and ratings)
const SkillsSection: React.FC<{ defaultOpen?: boolean }> = ({ defaultOpen = true }) => {
    const dispatch = useDispatch();
    const skills = useSelector(selectSkills);
    const [newCategory, setNewCategory] = useState('');
    const { getToken } = useAuth();
    const [skillSearch, setSkillSearch] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [showResults, setShowResults] = useState(false);
    const searchRef = React.useRef<HTMLDivElement>(null);

    // Default category if none is specified
    const DEFAULT_CATEGORY = 'Skills';

    React.useEffect(() => {
        const searchSkills = async () => {
            if (!showResults && skillSearch.length < 2) {
                setSearchResults([]);
                return;
            }
            try {
                const token = await getToken();
                const response = await fetch(`${getApiUrl(API_ENDPOINTS.profile.skillsSearch)}?q=${skillSearch}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (response.ok) {
                    const data = await response.json();
                    setSearchResults(data);
                    setShowResults(true);
                }
            } catch (error) {
                console.error('Error searching skills:', error);
            }
        };

        const timeoutId = setTimeout(searchSkills, 300);
        return () => clearTimeout(timeoutId);
    }, [skillSearch, getToken]);

    React.useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
                setShowResults(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSelectSkill = (skill: any) => {
        const category = newCategory.trim() || DEFAULT_CATEGORY;

        // Ensure skill doesn't already exist in the selected category
        const exists = skills.some(s =>
            s.name?.toLowerCase() === skill.name?.toLowerCase() &&
            (s.category || DEFAULT_CATEGORY).toLowerCase() === category.toLowerCase()
        );

        if (!exists) {
            dispatch(addSkill({ name: skill.name, category }));
        }

        setSkillSearch('');
        setShowResults(false);
    };

    const handleAddSkill = () => {
        const trimmedName = skillSearch.trim();
        const category = newCategory.trim() || DEFAULT_CATEGORY;

        if (trimmedName) {
            // Check if skill exists in this category
            const exists = skills.some(s =>
                s.name?.toLowerCase() === trimmedName.toLowerCase() &&
                (s.category || DEFAULT_CATEGORY).toLowerCase() === category.toLowerCase()
            );

            if (!exists) {
                dispatch(addSkill({ name: trimmedName, category }));
                setSkillSearch('');
                setShowResults(false);
            }
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAddSkill();
        }
    };

    const handleRemoveSkill = (index: number) => {
        dispatch(removeSkill(index));
    };

    const handleUpdateRating = (index: number, ratingStr: string) => {
        const rating = parseInt(ratingStr, 10);
        if (!isNaN(rating)) {
            dispatch(updateSkill({ index, data: { rating } }));
        }
    };

    const handleRemoveRating = (index: number) => {
        dispatch(updateSkill({ index, data: { rating: undefined } }));
    };

    // Group skills by category for display
    const groupedSkills = skills.reduce((acc, skill, index) => {
        const cat = skill.category || DEFAULT_CATEGORY;
        if (!acc[cat]) acc[cat] = [];
        acc[cat].push({ skill, index });
        return acc;
    }, {} as Record<string, Array<{ skill: StructuredSkill; index: number }>>);

    return (
        <CollapsibleSection
            title="Skills & Expertise"
            icon={<SkillsIcon />}
            defaultOpen={defaultOpen}
        >
            <div style={{ marginBottom: '24px', background: '#f9fafb', padding: '16px', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                <div style={{ marginBottom: '12px' }}>
                    <FieldLabel label="New Skill Category (Headline)" />
                </div>

                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <input
                        type="text"
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value)}
                        placeholder="e.g. Frontend Development, Design Tools..."
                        style={{ ...inputStyle, flex: 1 }}
                        onFocus={(e) => (e.target.style.borderColor = '#10B981')}
                        onBlur={(e) => (e.target.style.borderColor = '#e5e7eb')}
                    />
                    <button
                        type="button"
                        onClick={() => {
                            if (!newCategory.trim()) return;
                            alert("Please type a skill below to add it to this category.");
                        }}
                        style={{
                            padding: '0 16px',
                            background: '#f3f4f6',
                            color: '#4b5563',
                            border: '1px solid #e5e7eb',
                            borderRadius: '8px',
                            height: '42px',
                            fontSize: '14px',
                            fontWeight: 500
                        }}
                    >
                        Set Category
                    </button>
                </div>
            </div>

            {skills.length === 0 ? (
                <p style={{
                    color: '#9ca3af',
                    fontSize: '14px',
                    textAlign: 'center',
                    padding: '20px',
                    background: '#f9fafb',
                    borderRadius: '8px',
                    margin: 0,
                    border: '1px dashed #e5e7eb'
                }}>
                    No skills added yet. Type a category above, then search for a skill below.
                </p>
            ) : null}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {Object.entries(groupedSkills).map(([category, categorySkills]) => (
                    <div key={category} style={{ border: '1px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden' }}>
                        <div style={{
                            background: '#f3f4f6',
                            padding: '12px 16px',
                            borderBottom: '1px solid #e5e7eb',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                        }}>
                            <span style={{ fontWeight: 600, fontSize: '15px', color: '#111827' }}>
                                {category}
                            </span>
                        </div>

                        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {/* Skills List for this Category */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {categorySkills.map(({ skill, index }) => (
                                    <div
                                        key={index}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '10px 12px',
                                            background: '#fff',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: '8px',
                                            gap: '12px'
                                        }}
                                    >
                                        {/* Skill name */}
                                        <span style={{ fontWeight: 500, color: '#374151', minWidth: '100px', fontSize: '14px' }}>
                                            {skill.name}
                                        </span>

                                        {/* Rating area */}
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, justifyContent: 'flex-end' }}>
                                            {skill.rating !== undefined && skill.rating !== null ? (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, maxWidth: '220px' }}>
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="100"
                                                        value={skill.rating}
                                                        onChange={(e) => handleUpdateRating(index, e.target.value)}
                                                        style={{ width: '100%', cursor: 'pointer', accentColor: '#10B981' }}
                                                    />
                                                    <span style={{ fontSize: '12px', color: '#10B981', fontWeight: 600, minWidth: '34px', textAlign: 'right' }}>
                                                        {skill.rating}%
                                                    </span>
                                                    <button
                                                        onClick={() => handleRemoveRating(index)}
                                                        type="button"
                                                        title="Remove rating"
                                                        style={{
                                                            background: 'none', border: 'none', color: '#9ca3af',
                                                            cursor: 'pointer', padding: '2px', fontSize: '11px',
                                                            textDecoration: 'underline', whiteSpace: 'nowrap'
                                                        }}
                                                    >
                                                        Clear
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => handleUpdateRating(index, '80')}
                                                    type="button"
                                                    style={{
                                                        background: 'none',
                                                        border: '1px dashed #d1d5db',
                                                        color: '#6b7280',
                                                        borderRadius: '4px',
                                                        padding: '3px 8px',
                                                        fontSize: '12px',
                                                        cursor: 'pointer',
                                                        whiteSpace: 'nowrap'
                                                    }}
                                                    onMouseOver={(e) => { e.currentTarget.style.borderColor = '#10B981'; e.currentTarget.style.color = '#10B981'; }}
                                                    onMouseOut={(e) => { e.currentTarget.style.borderColor = '#d1d5db'; e.currentTarget.style.color = '#6b7280'; }}
                                                >
                                                    + Add Rating
                                                </button>
                                            )}

                                            {/* Delete */}
                                            <button
                                                onClick={() => handleRemoveSkill(index)}
                                                type="button"
                                                title="Remove skill"
                                                style={{
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    width: '24px', height: '24px', background: '#fef2f2',
                                                    border: 'none', borderRadius: '50%', cursor: 'pointer', color: '#ef4444'
                                                }}
                                            >
                                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Add New Skill Input Area for this specific category */}
                            <div style={{ marginTop: '8px', paddingTop: '16px', borderTop: '1px dashed #e5e7eb' }}>
                                <div style={{ fontSize: '13px', color: '#6b7280', marginBottom: '8px', fontWeight: 500 }}>
                                    Add a skill to {category}
                                </div>
                                <div style={{ display: 'flex', gap: '12px', position: 'relative' }} ref={searchRef}>
                                    <div style={{ position: 'relative', flex: 1 }}>
                                        <Search style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', width: '16px', height: '16px' }} />
                                        <input
                                            type="text"
                                            value={newCategory === category ? skillSearch : ''}
                                            onChange={(e) => {
                                                setNewCategory(category);
                                                setSkillSearch(e.target.value);
                                                setShowResults(true);
                                            }}
                                            onKeyPress={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    setNewCategory(category);
                                                    handleAddSkill();
                                                }
                                            }}
                                            onFocus={() => {
                                                setNewCategory(category);
                                                setShowResults(true);
                                            }}
                                            placeholder={`Search skills to add to ${category}...`}
                                            style={{ ...inputStyle, paddingLeft: '36px', width: '100%', height: '38px', fontSize: '14px' }}
                                            onBlur={(e) => (e.target.style.borderColor = '#e5e7eb')}
                                        />
                                        {/* Dropdown Results */}
                                        {showResults && newCategory === category && searchResults.length > 0 && (
                                            <div style={{
                                                position: 'absolute',
                                                zIndex: 10,
                                                width: '100%',
                                                marginTop: '4px',
                                                background: '#fff',
                                                border: '1px solid #e5e7eb',
                                                borderRadius: '8px',
                                                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                                                maxHeight: '200px',
                                                overflowY: 'auto'
                                            }}>
                                                {searchResults.map((srvSkill) => (
                                                    <button
                                                        key={srvSkill.id}
                                                        onClick={() => {
                                                            setNewCategory(category);
                                                            handleSelectSkill(srvSkill);
                                                        }}
                                                        style={{
                                                            width: '100%',
                                                            textAlign: 'left',
                                                            padding: '8px 16px',
                                                            background: 'transparent',
                                                            border: 'none',
                                                            borderBottom: '1px solid #f3f4f6',
                                                            cursor: 'pointer',
                                                            fontSize: '13px',
                                                            color: '#374151'
                                                        }}
                                                        onMouseOver={(e) => e.currentTarget.style.background = '#f9fafb'}
                                                        onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
                                                        type="button"
                                                    >
                                                        {srvSkill.name}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        onClick={() => {
                                            setNewCategory(category);
                                            handleAddSkill();
                                        }}
                                        type="button"
                                        disabled={!skillSearch.trim() || newCategory !== category}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '4px',
                                            padding: '0 16px',
                                            background: (skillSearch.trim() && newCategory === category) ? '#10B981' : '#d1d5db',
                                            color: '#fff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            fontSize: '13px',
                                            fontWeight: 500,
                                            cursor: (skillSearch.trim() && newCategory === category) ? 'pointer' : 'not-allowed',
                                            transition: 'background 0.15s ease',
                                            height: '38px',
                                        }}
                                    >
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                                        </svg>
                                        Add
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* UI to add the very first skill if there are none, or to add a brand new category */}
            <div style={{ marginTop: '24px', padding: '16px', borderTop: '1px solid #e5e7eb' }}>
                <div style={{ fontSize: '14px', fontWeight: 500, color: '#374151', marginBottom: '12px' }}>
                    {skills.length === 0 ? "Start by adding your first skill" : "Add a skill to a New Category"}
                </div>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }} ref={skills.length === 0 ? searchRef : null}>
                    <div style={{ flex: '1 1 200px' }}>
                        <input
                            type="text"
                            value={skills.length === 0 ? newCategory : (newCategory !== '' && !groupedSkills[newCategory] ? newCategory : '')}
                            onChange={(e) => setNewCategory(e.target.value)}
                            placeholder="New Heading (e.g. Frontend)"
                            style={inputStyle}
                        />
                    </div>
                    <div style={{ flex: '2 1 300px', display: 'flex', gap: '8px', position: 'relative' }}>
                        <div style={{ position: 'relative', flex: 1 }}>
                            <Search style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', width: '18px', height: '18px' }} />
                            <input
                                type="text"
                                value={newCategory && !groupedSkills[newCategory] ? skillSearch : (skills.length === 0 ? skillSearch : '')}
                                onChange={(e) => {
                                    setSkillSearch(e.target.value);
                                    if (skills.length === 0 && !newCategory) {
                                        setNewCategory(DEFAULT_CATEGORY);
                                    }
                                    setShowResults(true);
                                }}
                                onKeyPress={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddSkill();
                                    }
                                }}
                                onFocus={() => setShowResults(true)}
                                placeholder="Search skill to initialize heading..."
                                style={{ ...inputStyle, paddingLeft: '38px', width: '100%' }}
                            />
                            {/* Dropdown Results (global) */}
                            {showResults && (!newCategory || !groupedSkills[newCategory] || skills.length === 0) && searchResults.length > 0 && (
                                <div style={{
                                    position: 'absolute',
                                    zIndex: 10,
                                    width: '100%',
                                    marginTop: '4px',
                                    background: '#fff',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: '8px',
                                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                                    maxHeight: '200px',
                                    overflowY: 'auto'
                                }}>
                                    {searchResults.map((srvSkill) => (
                                        <button
                                            key={srvSkill.id}
                                            onClick={() => handleSelectSkill(srvSkill)}
                                            style={{
                                                width: '100%',
                                                textAlign: 'left',
                                                padding: '10px 16px',
                                                background: 'transparent',
                                                border: 'none',
                                                borderBottom: '1px solid #f3f4f6',
                                                cursor: 'pointer',
                                                fontSize: '14px',
                                                color: '#374151'
                                            }}
                                            onMouseOver={(e) => e.currentTarget.style.background = '#f9fafb'}
                                            type="button"
                                        >
                                            {srvSkill.name}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        <button
                            onClick={handleAddSkill}
                            type="button"
                            disabled={!skillSearch.trim()}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '0 20px',
                                background: skillSearch.trim() ? '#10B981' : '#d1d5db',
                                color: '#fff',
                                border: 'none',
                                borderRadius: '8px',
                                fontSize: '14px',
                                fontWeight: 500,
                                cursor: skillSearch.trim() ? 'pointer' : 'not-allowed',
                                height: '42px',
                            }}
                        >
                            Add
                        </button>
                    </div>
                </div>
            </div>
        </CollapsibleSection>
    );
};


// Generic Multi-Entry Section for Experience, Education, Projects, Certifications
interface GenericMultiEntrySectionProps {
    sectionType: Exclude<MultiEntrySectionType, 'skills'>;
    defaultOpen?: boolean;
}

const GenericMultiEntrySection: React.FC<GenericMultiEntrySectionProps> = ({
    sectionType,
    defaultOpen = true,
}) => {
    const dispatch = useDispatch();
    const config = sectionConfig[sectionType];

    // Select the appropriate data based on section type
    const experiences = useSelector(selectExperiences);
    const educations = useSelector(selectEducations);
    const projects = useSelector(selectProjects);
    const certifications = useSelector(selectCertifications);
    const publications = useSelector(selectPublications);

    const entries = (() => {
        switch (sectionType) {
            case 'experience':
                return experiences;
            case 'education':
                return educations;
            case 'projects':
                return projects;
            case 'certifications':
                return certifications;
            case 'publications':
                return publications;
            default:
                return [];
        }
    })();

    const [generatingFields, setGeneratingFields] = useState<Record<string, boolean>>({});

    const handleAiMagic = async (index: number, fieldName: string) => {
        if (fieldName !== 'description') return;
        if (sectionType !== 'experience' && sectionType !== 'projects') return;

        const entry = entries[index] as Record<string, any>;
        const description = (entry.description as string) || '';
        const trimmedDescription = description.trim();

        if (trimmedDescription.length === 0) {
            alert('Please enter some text in the description first for AI to improve.');
            return;
        }

        const fieldKey = `${index}-${fieldName}`;
        setGeneratingFields(prev => ({ ...prev, [fieldKey]: true }));

        try {
            const clerkToken = await window.Clerk?.session?.getToken();

            if (!clerkToken) {
                throw new Error('Authentication required');
            }

            const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
            const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

            let response: Response;

            if (sectionType === 'experience') {
                const expEntry = entry as Experience;
                response = await fetch(`${API_URL}/resume-builder/ai/improve-experience`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${clerkToken}`,
                    },
                    body: JSON.stringify({
                        description: trimmedDescription,
                        role: expEntry.role,
                        company: expEntry.company,
                    }),
                });
            } else {
                // sectionType === 'projects'
                const projEntry = entry as Project;
                response = await fetch(`${API_URL}/resume-builder/ai/improve-project`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${clerkToken}`,
                    },
                    body: JSON.stringify({
                        description: trimmedDescription,
                        project_name: projEntry.name,
                    }),
                });
            }

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to generate bullet points');
            }

            const data = await response.json();

            if (sectionType === 'experience' && data.success && data.data?.improved_experience) {
                handleUpdate(index, fieldName, data.data.improved_experience);
            } else if (sectionType === 'projects' && data.success && data.data?.improved_project) {
                handleUpdate(index, fieldName, data.data.improved_project);
            } else {
                throw new Error('Invalid response from server');
            }
        } catch (err: any) {
            console.error('AI generation error:', err);
            alert(err.message || 'Failed to improve description');
        } finally {
            setGeneratingFields(prev => ({ ...prev, [fieldKey]: false }));
        }
    };

    const handleAdd = () => {
        const newEntry = { ...config.emptyEntry };
        switch (sectionType) {
            case 'experience':
                dispatch(addExperience(newEntry as unknown as Experience));
                break;
            case 'education':
                dispatch(addEducation(newEntry as unknown as Education));
                break;
            case 'projects':
                dispatch(addProject(newEntry as unknown as Project));
                break;
            case 'certifications':
                dispatch(addCertification(newEntry as unknown as Certification));
                break;
            case 'publications':
                dispatch(addPublication(newEntry as unknown as Publication));
                break;
        }
    };

    const handleUpdate = (index: number, field: string, value: unknown) => {
        const data = { [field]: value };
        switch (sectionType) {
            case 'experience':
                dispatch(updateExperience({ index, data: data as Partial<Experience> }));
                break;
            case 'education':
                dispatch(updateEducation({ index, data: data as Partial<Education> }));
                break;
            case 'projects':
                dispatch(updateProject({ index, data: data as Partial<Project> }));
                break;
            case 'certifications':
                dispatch(updateCertification({ index, data: data as Partial<Certification> }));
                break;
            case 'publications':
                dispatch(updatePublication({ index, data: data as Partial<Publication> }));
                break;
        }
    };

    const handleRemove = (index: number) => {
        switch (sectionType) {
            case 'experience':
                dispatch(removeExperience(index));
                break;
            case 'education':
                dispatch(removeEducation(index));
                break;
            case 'projects':
                dispatch(removeProject(index));
                break;
            case 'certifications':
                dispatch(removeCertification(index));
                break;
            case 'publications':
                dispatch(removePublication(index));
                break;
        }
    };

    const getAddButtonText = () => {
        switch (sectionType) {
            case 'experience':
                return 'Add Experience';
            case 'education':
                return 'Add Education';
            case 'projects':
                return 'Add Project';
            case 'certifications':
                return 'Add Certification';
            case 'publications':
                return 'Add Publication';
            default:
                return 'Add';
        }
    };

    return (
        <CollapsibleSection
            title={config.title}
            icon={config.icon}
            defaultOpen={defaultOpen}
            onAdd={handleAdd}
            addButtonText={getAddButtonText()}
        >
            {entries.length === 0 ? (
                <p style={{
                    color: '#9ca3af',
                    fontSize: '14px',
                    textAlign: 'center',
                    padding: '20px',
                    background: '#f9fafb',
                    borderRadius: '8px',
                    margin: 0,
                }}>
                    No {config.title.toLowerCase()} added yet. Click the button above to add one.
                </p>
            ) : (
                entries.map((entry, index) => (
                    <EntryForm
                        key={entry.id || index}
                        fields={config.fields}
                        entry={entry as Record<string, unknown>}
                        index={index}
                        onUpdate={handleUpdate}
                        onRemove={handleRemove}
                        getEntryTitle={config.getEntryTitle}
                        onAiMagic={(sectionType === 'experience' || sectionType === 'projects') ? handleAiMagic : undefined}
                        generatingFields={generatingFields}
                    />
                ))
            )}
        </CollapsibleSection>
    );
};

// Main MultiEntrySection Component
const MultiEntrySection: React.FC<MultiEntrySectionProps> = ({ sectionType, defaultOpen = true }) => {
    if (sectionType === 'skills') {
        return <SkillsSection defaultOpen={defaultOpen} />;
    }

    return <GenericMultiEntrySection sectionType={sectionType} defaultOpen={defaultOpen} />;
};

export default MultiEntrySection;
