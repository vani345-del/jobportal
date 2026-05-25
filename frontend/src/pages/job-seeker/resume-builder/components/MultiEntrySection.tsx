import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
    setExperiences,
    selectExperiences,
    setEducations,
    selectEducations,
    setSkills,
    selectSkills,
    setSkillsCategoryOrder,
    selectSkillsCategoryOrder,
    setProjects,
    selectProjects,
    setCertifications,
    selectCertifications,
    setPublications,
    selectPublications,
    type Experience,
    type Education,
    type StructuredSkill,
    type Project,
    type Certification,
    type Publication,
} from '../../../../store/slices/resume-builder/editorSlice';
import type { RootState } from '../../../../store';
import { useAuth } from '@clerk/clerk-react';
import { getApiUrl, API_ENDPOINTS } from '../../../../config/api';
import { Search } from 'lucide-react';
import AiInstructionModal from './AiInstructionModal';

declare global {
    interface Window {
        Clerk?: {
            session?: {
                getToken: () => Promise<string | null>;
            };
        };
    }
}

export type MultiEntrySectionType = 'experience' | 'education' | 'skills' | 'projects' | 'certifications' | 'publications';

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

const FieldLabel: React.FC<{ label: string; required?: boolean }> = ({ label, required }) => (
    <label style={{
        display: 'block',
        fontSize: '12px',
        fontWeight: 500,
        color: '#6b7280',
        marginBottom: '4px',
        marginTop: '12px',
        background: 'white',
    }}>
        {label}{required && <span style={{ color: '#ef4444' }}>*</span>}
    </label>
);

const parseBulletItems = (text: string): string[] => {
    if (!text) return [];
    return text
        .split('\n')
        .map((line) => {
            const trimmed = line.trim();
            const hadBulletMarker = /^[\u2022\-*]\s*$/.test(trimmed);
            return {
                cleaned: trimmed.replace(/^[\u2022\-*]\s*/, '').trim(),
                hadBulletMarker,
            };
        })
        .filter((line) => line.cleaned.length > 0 || line.hadBulletMarker)
        .map((line) => line.cleaned);
};

const serializeBulletItems = (items: string[]): string => {
    return items.map((item) => `• ${(item || '').trim()}`).join('\n');
};

const normalizeAiDescriptionToBullets = (text: string): string => {
    const raw = (text || '').trim();
    if (!raw) return '';

    const normalized = raw
        .replace(/\r\n/g, '\n')
        .replace(/\s+\d+[\).:-]\s+/g, '\n• ')
        .replace(/(?:^|\n)\s*\d+[\).:-]\s+/g, '\n• ')
        .trim();

    let items = parseBulletItems(normalized);
    if (items.length <= 1 && !normalized.includes('\n')) {
        const sentenceItems = normalized
            .split(/(?<=[.!?])\s+/)
            .map((item) => item.trim())
            .filter(Boolean);
        if (sentenceItems.length > 1) {
            items = sentenceItems;
        }
    }

    return serializeBulletItems(items);
};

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
    { name: 'location', label: 'Location', type: 'text', placeholder: 'e.g. New York, NY', gridColumn: 'half' },
    { name: 'gpa', label: 'GPA', type: 'text', placeholder: 'e.g. 3.8', gridColumn: 'half' },
    { name: 'start_date', label: 'Start Date', type: 'date', gridColumn: 'half' },
    { name: 'end_date', label: 'End Date', type: 'date', gridColumn: 'half' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'Additional details, achievements, honors...', gridColumn: 'full' },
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
        emptyEntry: { institution: '', degree: '', field_of_study: '', location: '', gpa: '', start_date: '', end_date: '', description: '' },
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

interface CollapsibleSectionProps {
    title: string;
    icon: React.ReactNode;
    defaultOpen?: boolean;
    children: React.ReactNode;
    onAdd?: () => void;
    addButtonText?: string;
    helperText?: string;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
    title, icon, defaultOpen = true, children, onAdd, addButtonText = 'Add', helperText,
}) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div style={{ border: '1px solid #e5e7eb', borderRadius: '12px', marginBottom: '16px', overflow: 'hidden', background: '#fff' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: isOpen ? '1px solid #f3f4f6' : 'none' }}>
                <button onClick={() => setIsOpen(!isOpen)} type="button" style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '15px', fontWeight: 600, color: '#1f2937', padding: 0 }}>
                    {icon}
                    {title}
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease', marginLeft: '4px' }}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                </button>
                {onAdd && (
                    <button onClick={() => { onAdd(); setIsOpen(true); }} type="button" style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', background: '#10B981', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: 500, cursor: 'pointer' }} onMouseOver={(e) => (e.currentTarget.style.background = '#059669')} onMouseOut={(e) => (e.currentTarget.style.background = '#10B981')}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
                        {addButtonText}
                    </button>
                )}
            </div>
            {isOpen && (
                <div style={{ padding: '16px 20px' }}>
                    {helperText && (
                        <div style={{
                            marginBottom: '12px',
                            fontSize: '12px',
                            color: '#6b7280',
                            background: '#f9fafb',
                            border: '1px solid #e5e7eb',
                            borderRadius: '8px',
                            padding: '8px 10px',
                        }}>
                            {helperText}
                        </div>
                    )}
                    {children}
                </div>
            )}
        </div>
    );
};

interface EntryItemProps {
    title: string;
    index: number;
    defaultExpanded?: boolean;
    onRemove: () => void;
    children: React.ReactNode;
    isDragging?: boolean;
    onDragStart?: () => void;
    onDragEnd?: () => void;
    onDrop?: () => void;
    onDragOver?: (e: React.DragEvent<HTMLDivElement>) => void;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
}

const EntryItem: React.FC<EntryItemProps> = ({
    title,
    index,
    defaultExpanded = true,
    onRemove,
    children,
    isDragging = false,
    onDragStart,
    onDragEnd,
    onDrop,
    onDragOver,
    canMoveUp = false,
    canMoveDown = false,
    onMoveUp,
    onMoveDown,
}) => {
    const [isExpanded, setIsExpanded] = useState(defaultExpanded);
    return (
        <div
            draggable
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onDrop={onDrop}
            onDragOver={onDragOver}
            style={{
                border: isDragging ? '1px dashed #10B981' : '1px solid #e5e7eb',
                borderRadius: '8px',
                marginBottom: '12px',
                overflow: 'hidden',
                background: '#fafafa',
                transition: 'border-color 0.15s ease',
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#f9fafb', borderBottom: isExpanded ? '1px solid #e5e7eb' : 'none' }}>
                <button onClick={() => setIsExpanded(!isExpanded)} type="button" style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '14px', fontWeight: 500, color: '#374151', padding: 0 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', color: '#9ca3af', cursor: 'grab' }} title="Drag to reorder">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="9" cy="5" r="1"></circle>
                            <circle cx="9" cy="12" r="1"></circle>
                            <circle cx="9" cy="19" r="1"></circle>
                            <circle cx="15" cy="5" r="1"></circle>
                            <circle cx="15" cy="12" r="1"></circle>
                            <circle cx="15" cy="19" r="1"></circle>
                        </svg>
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px', height: '24px', background: '#10B981', color: '#fff', borderRadius: '50%', fontSize: '12px', fontWeight: 600 }}>{index + 1}</span>
                    {title}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                        onClick={onMoveUp}
                        type="button"
                        disabled={!canMoveUp}
                        title="Move up"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '28px',
                            height: '28px',
                            background: 'transparent',
                            border: '1px solid #e5e7eb',
                            borderRadius: '6px',
                            cursor: canMoveUp ? 'pointer' : 'not-allowed',
                            color: canMoveUp ? '#6b7280' : '#d1d5db',
                        }}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M18 15l-6-6-6 6" />
                        </svg>
                    </button>
                    <button
                        onClick={onMoveDown}
                        type="button"
                        disabled={!canMoveDown}
                        title="Move down"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '28px',
                            height: '28px',
                            background: 'transparent',
                            border: '1px solid #e5e7eb',
                            borderRadius: '6px',
                            cursor: canMoveDown ? 'pointer' : 'not-allowed',
                            color: canMoveDown ? '#6b7280' : '#d1d5db',
                        }}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                        </svg>
                    </button>
                    <button onClick={onRemove} type="button" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', background: 'transparent', border: '1px solid #e5e7eb', borderRadius: '6px', cursor: 'pointer', color: '#6b7280' }} onMouseOver={(e) => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.borderColor = '#fecaca'; e.currentTarget.style.color = '#ef4444'; }} onMouseOut={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = '#e5e7eb'; e.currentTarget.style.color = '#6b7280'; }} title="Remove entry">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                </div>
            </div>
            {isExpanded && <div style={{ padding: '12px 16px' }}>{children}</div>}
        </div>
    );
};

interface DynamicFieldProps {
    field: FieldConfig;
    value: unknown;
    entry?: Record<string, unknown>;
    onChange: (value: unknown) => void;
    onAiMagic?: (fieldName: string) => void;
    isGenerating?: boolean;
}

const DynamicField: React.FC<DynamicFieldProps> = ({ field, value, entry, onChange, onAiMagic, isGenerating }) => {
    const [draggingBulletIndex, setDraggingBulletIndex] = useState<number | null>(null);
    const handleFocus = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => { e.target.style.borderColor = '#10B981'; };
    const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => { e.target.style.borderColor = '#e5e7eb'; };

    if (field.type === 'checkbox') {
        return (
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', color: '#374151', cursor: 'pointer', marginTop: '12px' }}>
                <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#10B981' }} />
                {field.label}
            </label>
        );
    }

    if (field.type === 'textarea') {
        const isDescriptionField = field.name === 'description';
        const rawItems = parseBulletItems((value as string) || '');
        const bulletItems = rawItems.length > 0 ? rawItems : [''];

        const commitBullets = (items: string[]) => {
            onChange(serializeBulletItems(items));
        };

        const updateBullet = (index: number, text: string) => {
            const next = [...bulletItems];
            next[index] = text;
            commitBullets(next);
        };

        const addBullet = () => {
            commitBullets([...bulletItems, '']);
        };

        const removeBullet = (index: number) => {
            const next = bulletItems.filter((_, i) => i !== index);
            if (next.length === 0) {
                onChange('');
                return;
            }
            commitBullets(next);
        };

        const reorderBullets = (from: number, to: number) => {
            if (from === to || from < 0 || to < 0 || from >= bulletItems.length || to >= bulletItems.length) return;
            const next = [...bulletItems];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            commitBullets(next);
        };

        if (isDescriptionField) {
            return (
                <div style={{ position: 'relative' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <FieldLabel label={`${field.label} (Bullet points)`} required={field.required} />
                        {onAiMagic && (
                            <button type="button" onClick={() => onAiMagic(field.name)} disabled={isGenerating} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', fontSize: '12px', fontWeight: 600, color: 'white', background: isGenerating ? '#d1d5db' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', border: 'none', borderRadius: '8px', cursor: isGenerating ? 'not-allowed' : 'pointer', marginBottom: '4px', boxShadow: isGenerating ? 'none' : '0 2px 8px rgba(102,126,234,0.3)' }}>
                                {isGenerating ? <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg><span>Improving...</span></> : <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg><span>AI Magic</span></>}
                            </button>
                        )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                        {bulletItems.map((item, index) => (
                            <div
                                key={`bullet-${index}`}
                                draggable
                                onDragStart={() => setDraggingBulletIndex(index)}
                                onDragEnd={() => setDraggingBulletIndex(null)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => {
                                    if (draggingBulletIndex !== null) {
                                        reorderBullets(draggingBulletIndex, index);
                                    }
                                    setDraggingBulletIndex(null);
                                }}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    border: draggingBulletIndex === index ? '1px dashed #10B981' : '1px solid #e5e7eb',
                                    borderRadius: '8px',
                                    padding: '6px 8px',
                                    background: '#fff',
                                }}
                            >
                                <span title="Drag bullet" style={{ color: '#9ca3af', cursor: 'grab', userSelect: 'none' }}>⋮⋮</span>
                                <span style={{ color: '#10B981', fontWeight: 700 }}>•</span>
                                <input
                                    type="text"
                                    value={item}
                                    onChange={(e) => updateBullet(index, e.target.value)}
                                    placeholder="Add a bullet point"
                                    style={{ ...inputStyle, background: '#fff', height: '34px', padding: '6px 10px' }}
                                    onFocus={handleFocus}
                                    onBlur={handleBlur}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            const next = [...bulletItems];
                                            next.splice(index + 1, 0, '');
                                            commitBullets(next);
                                        }
                                    }}
                                    disabled={isGenerating}
                                />
                                <button type="button" title="Move up" disabled={index === 0} onClick={() => reorderBullets(index, index - 1)} style={{ border: '1px solid #d1d5db', borderRadius: '6px', background: '#fff', color: index === 0 ? '#d1d5db' : '#6b7280', cursor: index === 0 ? 'not-allowed' : 'pointer', padding: '2px 6px' }}>↑</button>
                                <button type="button" title="Move down" disabled={index === bulletItems.length - 1} onClick={() => reorderBullets(index, index + 1)} style={{ border: '1px solid #d1d5db', borderRadius: '6px', background: '#fff', color: index === bulletItems.length - 1 ? '#d1d5db' : '#6b7280', cursor: index === bulletItems.length - 1 ? 'not-allowed' : 'pointer', padding: '2px 6px' }}>↓</button>
                                <button type="button" title="Remove bullet" onClick={() => removeBullet(index)} style={{ border: '1px solid #fecaca', borderRadius: '6px', background: '#fff', color: '#ef4444', cursor: 'pointer', padding: '2px 6px' }}>✕</button>
                            </div>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={addBullet}
                        disabled={isGenerating}
                        style={{
                            marginTop: '8px',
                            padding: '6px 10px',
                            border: '1px solid #10B981',
                            borderRadius: '6px',
                            background: '#ecfdf5',
                            color: '#047857',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: isGenerating ? 'not-allowed' : 'pointer',
                        }}
                    >
                        + Add Bullet Point
                    </button>
                </div>
            );
        }

        return (
            <div style={{ position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <FieldLabel label={field.label} required={field.required} />
                    {onAiMagic && field.name === 'description' && (
                        <button type="button" onClick={() => onAiMagic(field.name)} disabled={isGenerating} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', fontSize: '12px', fontWeight: 600, color: 'white', background: isGenerating ? '#d1d5db' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', border: 'none', borderRadius: '8px', cursor: isGenerating ? 'not-allowed' : 'pointer', marginBottom: '4px', boxShadow: isGenerating ? 'none' : '0 2px 8px rgba(102,126,234,0.3)' }}>
                            {isGenerating ? <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg><span>Improving...</span></> : <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg><span>AI Magic</span></>}
                        </button>
                    )}
                </div>
                <textarea value={(value as string) || ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} rows={4} style={{ ...inputStyle, resize: 'vertical', minHeight: '100px', lineHeight: '1.6' }} onFocus={handleFocus} onBlur={handleBlur} disabled={isGenerating} />
            </div>
        );
    }

    const handleDateChange = (newValue: string) => {
        if (!entry || field.type !== 'date') {
            onChange(newValue);
            return;
        }

        const isStartDate = field.name.includes('start_date') || field.name.includes('issue_date');
        const isEndDate = field.name.includes('end_date') || field.name.includes('expiry_date');

        if (isStartDate && newValue) {
            const endDateKey = field.name.replace('start_date', 'end_date').replace('issue_date', 'expiry_date');
            const endVal = entry[endDateKey] as string;
            if (endVal && new Date(newValue) > new Date(endVal)) {
                alert('Start date cannot be after end date.');
                return;
            }
        }

        if (isEndDate && newValue) {
            const startDateKey = field.name.replace('end_date', 'start_date').replace('expiry_date', 'issue_date');
            const startVal = entry[startDateKey] as string;
            if (startVal && new Date(newValue) < new Date(startVal)) {
                alert('End date cannot be before start date.');
                return;
            }
        }

        onChange(newValue);
    };

    const handleTextChange = (newValue: string) => {
        if (field.name === 'gpa') {
            // Check if it's a valid number and >= 10
            const parsed = parseFloat(newValue);
            if (!isNaN(parsed) && parsed >= 10) {
                alert('GPA must be less than 10. If you have a percentage, please convert it to a 4.0 or 10.0 scale.');
                return;
            }
        }
        onChange(newValue);
    };

    return (
        <>
            <FieldLabel label={field.label} required={field.required} />
            <input
                type={field.type === 'date' ? 'date' : field.type === 'url' ? 'url' : 'text'}
                value={(value as string) || ''}
                onChange={(e) => field.type === 'date' ? handleDateChange(e.target.value) : handleTextChange(e.target.value)}
                placeholder={field.placeholder}
                style={inputStyle}
                onFocus={handleFocus}
                onBlur={handleBlur}
            />
        </>
    );
};

interface EntryFormProps {
    fields: FieldConfig[];
    entry: Record<string, unknown>;
    index: number;
    onUpdate: (index: number, field: string, value: unknown) => void;
    onRemove: (index: number) => void;
    getEntryTitle: (entry: Record<string, unknown>, index: number) => string;
    onAiMagic?: (index: number, fieldName: string) => void;
    generatingFields?: Record<string, boolean>;
    isDragging?: boolean;
    onDragStart?: () => void;
    onDragEnd?: () => void;
    onDrop?: () => void;
    onDragOver?: (e: React.DragEvent<HTMLDivElement>) => void;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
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
    isDragging = false,
    onDragStart,
    onDragEnd,
    onDrop,
    onDragOver,
    canMoveUp = false,
    canMoveDown = false,
    onMoveUp,
    onMoveDown,
}) => {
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
                                    <DynamicField field={hf} value={entry[hf.name]} entry={entry} onChange={(v) => onUpdate(index, hf.name, v)} onAiMagic={onAiMagic ? (fn) => onAiMagic(index, fn) : undefined} isGenerating={generatingFields[`${index}-${hf.name}`]} />
                                </div>
                            ))}
                        </div>
                    );
                    halfWidthBuffer = [];
                }
            } else {
                if (halfWidthBuffer.length > 0) {
                    result.push(
                        <div key={`half-${fieldIndex}-flush`} style={twoColStyle}>
                            {halfWidthBuffer.map((hf) => (
                                <div key={hf.name}>
                                    <DynamicField field={hf} value={entry[hf.name]} entry={entry} onChange={(v) => onUpdate(index, hf.name, v)} onAiMagic={onAiMagic ? (fn) => onAiMagic(index, fn) : undefined} isGenerating={generatingFields[`${index}-${hf.name}`]} />
                                </div>
                            ))}
                        </div>
                    );
                    halfWidthBuffer = [];
                }
                result.push(
                    <div key={field.name}>
                        <DynamicField field={field} value={entry[field.name]} entry={entry} onChange={(v) => onUpdate(index, field.name, v)} onAiMagic={onAiMagic ? (fn) => onAiMagic(index, fn) : undefined} isGenerating={generatingFields[`${index}-${field.name}`]} />
                    </div>
                );
            }
        });

        if (halfWidthBuffer.length > 0) {
            result.push(
                <div key="half-final" style={twoColStyle}>
                    {halfWidthBuffer.map((hf) => (
                        <div key={hf.name}>
                            <DynamicField field={hf} value={entry[hf.name]} entry={entry} onChange={(v) => onUpdate(index, hf.name, v)} onAiMagic={onAiMagic ? (fn) => onAiMagic(index, fn) : undefined} isGenerating={generatingFields[`${index}-${hf.name}`]} />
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
            isDragging={isDragging}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onDrop={onDrop}
            onDragOver={onDragOver}
            canMoveUp={canMoveUp}
            canMoveDown={canMoveDown}
            onMoveUp={onMoveUp}
            onMoveDown={onMoveDown}
        >
            {renderFields()}
        </EntryItem>
    );
};

// Skills Section — single unified add row, chips grouped by category
const SkillsSection: React.FC<{ defaultOpen?: boolean }> = ({ defaultOpen = true }) => {
    const dispatch = useDispatch();
    const skills = useSelector(selectSkills);
    const skillsCategoryOrder = useSelector(selectSkillsCategoryOrder);
    const templateId = useSelector((state: RootState) => state.resumeEditor.templateId);
    const { getToken } = useAuth();
    const DEFAULT_CATEGORY = 'Skills';
    const LEVEL_OPTIONS = ['Beginner', 'Intermediate', 'Advanced', 'Expert'] as const;
    
    // Template 165 supports progress bars with numeric ratings (1-10 scale converted to 0-100%)
    const isTemplate165 = Number(templateId) === 165;

    const [addCategory, setAddCategory] = useState('');
    const [skillInput, setSkillInput] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [showResults, setShowResults] = useState(false);
    const searchRef = React.useRef<HTMLDivElement>(null);
    const [draggingCategory, setDraggingCategory] = useState<string | null>(null);
    const [dragOverCategory, setDragOverCategory] = useState<string | null>(null);

    const areArraysEqual = (a: string[], b: string[]): boolean => {
        if (a.length !== b.length) return false;
        return a.every((value, index) => value === b[index]);
    };

    React.useEffect(() => {
        const run = async () => {
            if (skillInput.length < 1) { setSearchResults([]); return; }
            try {
                const token = await getToken();
                const query = encodeURIComponent(skillInput.trim());
                const res = await fetch(`${getApiUrl(API_ENDPOINTS.profile.skillsSearch)}?q=${query}`, { headers: { 'Authorization': `Bearer ${token}` } });
                if (res.ok) { const d = await res.json(); setSearchResults(d); setShowResults(true); }
            } catch { /* ignore */ }
        };
        const t = setTimeout(run, 250);
        return () => clearTimeout(t);
    }, [skillInput, getToken]);

    React.useEffect(() => {
        const handler = (e: MouseEvent) => { if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowResults(false); };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const resolvedCategory = () => addCategory.trim() || DEFAULT_CATEGORY;

    const normalizeSkill = (value: string) => value.trim().replace(/\s+/g, ' ');
    const levelToRating = (level: string): number | undefined => {
        switch (level) {
            case 'Beginner': return 30;
            case 'Intermediate': return 55;
            case 'Advanced': return 75;
            case 'Expert': return 90;
            default: return undefined;
        }
    };
    const ratingToLevel = (rating?: number): string => {
        if (rating === null || rating === undefined) return '';
        if (rating <= 35) return 'Beginner';
        if (rating <= 60) return 'Intermediate';
        if (rating <= 80) return 'Advanced';
        return 'Expert';
    };
    const stopSliderDrag = (event: React.SyntheticEvent) => {
        event.stopPropagation();
    };
    const getCategoryRating = (categorySkills: Array<{ skill: StructuredSkill }>): number => {
        const ratings = categorySkills
            .map(({ skill }) => skill.rating)
            .filter((rating) => rating !== null && rating !== undefined && rating > 0) as number[];
        if (ratings.length === 0) return 5;
        const avg = Math.round(ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length);
        const scaled = Math.round(avg / 10);
        if (scaled < 1) return 1;
        if (scaled > 10) return 10;
        return scaled;
    };

    const addSkillsFromInput = (input: string) => {
        const items = input
            .split(/[\n,;]+/)
            .map(normalizeSkill)
            .filter(Boolean);
        if (items.length === 0) return;

        const cat = resolvedCategory();
        const existingSet = new Set(
            skills
                .filter((s) => (s.category || DEFAULT_CATEGORY).toLowerCase() === cat.toLowerCase())
                .map((s) => (s.name || '').toLowerCase())
        );

        const nextSkills = [...skills];

        items.forEach((skillName) => {
            if (!existingSet.has(skillName.toLowerCase())) {
                nextSkills.push({ name: skillName, category: cat });
                existingSet.add(skillName.toLowerCase());
            }
        });

        dispatch(setSkills(nextSkills));

        setSkillInput('');
        setShowResults(false);
    };

    const handleSkillLevelChange = (index: number, level: string) => {
        const nextSkills = [...skills];
        if (!nextSkills[index]) return;
        nextSkills[index] = { ...nextSkills[index], rating: levelToRating(level) };
        dispatch(setSkills(nextSkills));
    };
    
    const handleCategoryRatingChange = (category: string, rating: number) => {
        const percentage = rating * 10;
        const nextSkills = skills.map((skill) => {
            const cat = (skill.category || DEFAULT_CATEGORY).trim() || DEFAULT_CATEGORY;
            if (cat !== category) return skill;
            return { ...skill, rating: percentage };
        });
        dispatch(setSkills(nextSkills));
    };

    const handleRemoveSkill = (index: number) => {
        const nextSkills = skills.filter((_, i) => i !== index);
        dispatch(setSkills(nextSkills));
    };

    const groupedSkills = skills.reduce((acc, skill, index) => {
        const cat = (skill.category || DEFAULT_CATEGORY).trim() || DEFAULT_CATEGORY;
        if (!acc[cat]) acc[cat] = [];
        acc[cat].push({ skill, index });
        return acc;
    }, {} as Record<string, Array<{ skill: StructuredSkill; index: number }>>);

    const derivedCategoryOrder = React.useMemo(() => {
        const unique: string[] = [];
        skills.forEach((skill) => {
            const cat = (skill.category || DEFAULT_CATEGORY).trim() || DEFAULT_CATEGORY;
            if (!unique.includes(cat)) {
                unique.push(cat);
            }
        });
        return unique;
    }, [skills]);

    const effectiveCategoryOrder = React.useMemo(() => {
        if (!skillsCategoryOrder || skillsCategoryOrder.length === 0) {
            return derivedCategoryOrder;
        }
        const normalizedStored = Array.from(new Set(skillsCategoryOrder.map((cat) => cat.trim()).filter(Boolean)));
        const filteredStored = normalizedStored.filter((cat) => derivedCategoryOrder.includes(cat));
        const extras = derivedCategoryOrder.filter((cat) => !filteredStored.includes(cat));
        return [...filteredStored, ...extras];
    }, [derivedCategoryOrder, skillsCategoryOrder]);

    React.useEffect(() => {
        if (!skillsCategoryOrder || skillsCategoryOrder.length === 0) return;
        if (!areArraysEqual(skillsCategoryOrder, effectiveCategoryOrder)) {
            dispatch(setSkillsCategoryOrder(effectiveCategoryOrder));
        }
    }, [skillsCategoryOrder, effectiveCategoryOrder, dispatch]);

    const handleCategoryReorder = (source: string, target: string) => {
        if (!source || !target || source === target) return;
        const nextOrder = [...effectiveCategoryOrder];
        const sourceIndex = nextOrder.indexOf(source);
        const targetIndex = nextOrder.indexOf(target);
        if (sourceIndex === -1 || targetIndex === -1) return;
        nextOrder.splice(sourceIndex, 1);
        nextOrder.splice(targetIndex, 0, source);
        dispatch(setSkillsCategoryOrder(nextOrder));
    };

    const existingCategories = derivedCategoryOrder;

    const chipStyle: React.CSSProperties = {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
        padding: '8px 10px', background: '#ffffff', border: '1px solid #e5e7eb',
        borderRadius: '10px', fontSize: '13px', color: '#111827', fontWeight: 500,
    };

    return (
        <CollapsibleSection title="Skills & Expertise" icon={<SkillsIcon />} defaultOpen={defaultOpen}>
            <SkillsCategoryManager
                skills={skills}
                effectiveCategoryOrder={effectiveCategoryOrder}
                groupedSkills={groupedSkills}
                isTemplate165={isTemplate165}
                draggingCategory={draggingCategory}
                dragOverCategory={dragOverCategory}
                searchResults={searchResults}
                showResults={showResults}
                addCategory={addCategory}
                skillInput={skillInput}
                searchRef={searchRef}
                LEVEL_OPTIONS={LEVEL_OPTIONS}
                DEFAULT_CATEGORY={DEFAULT_CATEGORY}
                setAddCategory={setAddCategory}
                setSkillInput={setSkillInput}
                setShowResults={setShowResults}
                setDraggingCategory={setDraggingCategory}
                setDragOverCategory={setDragOverCategory}
                addSkillsFromInput={addSkillsFromInput}
                handleSkillLevelChange={handleSkillLevelChange}
                handleCategoryRatingChange={handleCategoryRatingChange}
                handleRemoveSkill={handleRemoveSkill}
                handleCategoryReorder={handleCategoryReorder}
                getCategoryRating={getCategoryRating}
                ratingToLevel={ratingToLevel}
                stopSliderDrag={stopSliderDrag}
                dispatchSetSkills={(s) => dispatch(setSkills(s))}
            />
        </CollapsibleSection>
    );
};

// ─── Skills Category Manager — User-friendly card-based UI ─────────────────────
interface SkillsCategoryManagerProps {
    skills: StructuredSkill[];
    effectiveCategoryOrder: string[];
    groupedSkills: Record<string, Array<{ skill: StructuredSkill; index: number }>>;
    isTemplate165: boolean;
    draggingCategory: string | null;
    dragOverCategory: string | null;
    searchResults: any[];
    showResults: boolean;
    addCategory: string;
    skillInput: string;
    searchRef: React.RefObject<HTMLDivElement>;
    LEVEL_OPTIONS: readonly string[];
    DEFAULT_CATEGORY: string;
    setAddCategory: (v: string) => void;
    setSkillInput: (v: string) => void;
    setShowResults: (v: boolean) => void;
    setDraggingCategory: (v: string | null) => void;
    setDragOverCategory: (v: string | null) => void;
    addSkillsFromInput: (input: string) => void;
    handleSkillLevelChange: (index: number, level: string) => void;
    handleCategoryRatingChange: (category: string, rating: number) => void;
    handleRemoveSkill: (index: number) => void;
    handleCategoryReorder: (source: string, target: string) => void;
    getCategoryRating: (categorySkills: Array<{ skill: StructuredSkill }>) => number;
    ratingToLevel: (rating?: number) => string;
    stopSliderDrag: (event: React.SyntheticEvent) => void;
    dispatchSetSkills: (skills: StructuredSkill[]) => void;
}

const SkillsCategoryManager: React.FC<SkillsCategoryManagerProps> = ({
    skills,
    effectiveCategoryOrder,
    groupedSkills,
    isTemplate165,
    draggingCategory,
    dragOverCategory,
    searchResults,
    showResults,
    addCategory,
    skillInput,
    searchRef,
    LEVEL_OPTIONS,
    DEFAULT_CATEGORY,
    setAddCategory,
    setSkillInput,
    setShowResults,
    setDraggingCategory,
    setDragOverCategory,
    addSkillsFromInput,
    handleSkillLevelChange,
    handleCategoryRatingChange,
    handleRemoveSkill,
    handleCategoryReorder,
    getCategoryRating,
    ratingToLevel,
    stopSliderDrag,
    dispatchSetSkills,
}) => {
    // Modal state — purely UI, no business logic changes
    const [modalState, setModalState] = useState<{
        open: boolean;
        mode: 'create' | 'edit';
        category: string; // for edit mode: the original category name
    }>({ open: false, mode: 'create', category: '' });

    const [editCategoryName, setEditCategoryName] = useState('');

    const openCreateModal = () => {
        setModalState({ open: true, mode: 'create', category: '' });
        setEditCategoryName('');
        setAddCategory('');
        setSkillInput('');
    };

    const openEditModal = (category: string) => {
        setModalState({ open: true, mode: 'edit', category });
        setEditCategoryName(category === DEFAULT_CATEGORY ? '' : category);
        setAddCategory(category === DEFAULT_CATEGORY ? '' : category);
        setSkillInput('');
    };

    const closeModal = () => {
        setModalState({ open: false, mode: 'create', category: '' });
        setEditCategoryName('');
        setSkillInput('');
        setShowResults(false);
    };

    const handleRenameCategory = () => {
        const trimmed = editCategoryName.trim();
        if (!trimmed || modalState.mode !== 'edit') return;
        if (trimmed === modalState.category) return;
        // Update all skills in the old category to the new name
        const updated = skills.map((s) => {
            const cat = (s.category || DEFAULT_CATEGORY).trim() || DEFAULT_CATEGORY;
            if (cat === modalState.category) return { ...s, category: trimmed };
            return s;
        });
        dispatchSetSkills(updated);
        setModalState({ ...modalState, category: trimmed });
    };

    const handleDeleteCategory = (category: string) => {
        if (!confirm(`Delete the "${category === DEFAULT_CATEGORY ? 'General Skills' : category}" category and all its skills?`)) return;
        const updated = skills.filter((s) => {
            const cat = (s.category || DEFAULT_CATEGORY).trim() || DEFAULT_CATEGORY;
            return cat !== category;
        });
        dispatchSetSkills(updated);
        if (modalState.open && modalState.category === category) closeModal();
    };

    const modalCategory = modalState.mode === 'edit' ? modalState.category : (addCategory.trim() || DEFAULT_CATEGORY);
    const modalCategorySkills = modalCategory ? (groupedSkills[modalCategory] || []) : [];

    return (
        <div>
            {/* ─── Header with Add Category button ─────────────────────────────── */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '16px',
                padding: '14px 16px',
                background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)',
                border: '1px solid #d1fae5',
                borderRadius: '12px',
            }}>
                <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#065f46' }}>
                        Skill Categories
                    </div>
                    <div style={{ fontSize: '12px', color: '#059669', marginTop: '2px' }}>
                        Organize your skills into categories like "Technical", "Languages", or "Tools"
                    </div>
                </div>
                <button
                    type="button"
                    onClick={openCreateModal}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: '#10B981',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '8px 14px',
                        fontSize: '13px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        boxShadow: '0 1px 2px rgba(16,185,129,0.3)',
                    }}
                    onMouseOver={(e) => (e.currentTarget.style.background = '#059669')}
                    onMouseOut={(e) => (e.currentTarget.style.background = '#10B981')}
                    title="Create a new category"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                    Add Category
                </button>
            </div>

            {/* ─── Category Cards ─────────────────────────────────────────────── */}
            {skills.length === 0 ? (
                <div style={{
                    textAlign: 'center',
                    padding: '32px 20px',
                    background: '#f9fafb',
                    border: '2px dashed #e5e7eb',
                    borderRadius: '12px',
                }}>
                    <div style={{ fontSize: '32px', marginBottom: '8px' }}>🎯</div>
                    <p style={{ color: '#6b7280', fontSize: '14px', margin: 0, fontWeight: 500 }}>
                        No skills added yet
                    </p>
                    <p style={{ color: '#9ca3af', fontSize: '12px', margin: '4px 0 0 0' }}>
                        Click "Add Category" above to start organizing your skills
                    </p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {effectiveCategoryOrder.map((category) => {
                        const categorySkills = groupedSkills[category];
                        if (!categorySkills) return null;
                        const categoryRating = isTemplate165 ? getCategoryRating(categorySkills) : 0;
                        const categoryPercent = categoryRating * 10;
                        const isDragging = draggingCategory === category;
                        const isDragOver = dragOverCategory === category && draggingCategory !== category;

                        return (
                            <div
                                key={category}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'move';
                                    if (dragOverCategory !== category) setDragOverCategory(category);
                                }}
                                onDragEnter={(e) => {
                                    e.preventDefault();
                                    setDragOverCategory(category);
                                }}
                                onDragLeave={(e) => {
                                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                        setDragOverCategory(null);
                                    }
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    if (draggingCategory && draggingCategory !== category) {
                                        handleCategoryReorder(draggingCategory, category);
                                    }
                                    setDraggingCategory(null);
                                    setDragOverCategory(null);
                                }}
                                style={{
                                    background: '#ffffff',
                                    border: isDragOver ? '2px solid #10B981' : '1px solid #e5e7eb',
                                    borderRadius: '12px',
                                    padding: '14px 16px',
                                    transition: 'all 0.15s ease',
                                    opacity: isDragging ? 0.55 : 1,
                                    boxShadow: isDragOver ? '0 4px 12px rgba(16,185,129,0.15)' : '0 1px 2px rgba(0,0,0,0.04)',
                                }}
                            >
                                {/* Category Header */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '10px', flexWrap: 'wrap' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                                        <span
                                            draggable
                                            onDragStart={(e) => {
                                                e.dataTransfer.effectAllowed = 'move';
                                                e.dataTransfer.setData('text/plain', category);
                                                setDraggingCategory(category);
                                            }}
                                            onDragEnd={() => {
                                                setDraggingCategory(null);
                                                setDragOverCategory(null);
                                            }}
                                            title="Drag to reorder"
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                color: '#9ca3af',
                                                cursor: 'grab',
                                                userSelect: 'none',
                                                padding: '2px',
                                            }}
                                        >
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <circle cx="9" cy="5" r="1"></circle>
                                                <circle cx="9" cy="12" r="1"></circle>
                                                <circle cx="9" cy="19" r="1"></circle>
                                                <circle cx="15" cy="5" r="1"></circle>
                                                <circle cx="15" cy="12" r="1"></circle>
                                                <circle cx="15" cy="19" r="1"></circle>
                                            </svg>
                                        </span>
                                        <span style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>
                                            {category === DEFAULT_CATEGORY ? 'General Skills' : category}
                                        </span>
                                        <span style={{
                                            fontSize: '11px',
                                            fontWeight: 600,
                                            color: '#10B981',
                                            background: '#d1fae5',
                                            padding: '2px 8px',
                                            borderRadius: '999px',
                                        }}>
                                            {categorySkills.length}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <button
                                            type="button"
                                            onClick={() => openEditModal(category)}
                                            title="Edit category & skills"
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                background: '#f3f4f6',
                                                color: '#374151',
                                                border: '1px solid #e5e7eb',
                                                borderRadius: '6px',
                                                padding: '5px 10px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                                transition: 'all 0.15s ease',
                                            }}
                                            onMouseOver={(e) => { e.currentTarget.style.background = '#10B981'; e.currentTarget.style.color = '#fff'; e.currentTarget.style.borderColor = '#10B981'; }}
                                            onMouseOut={(e) => { e.currentTarget.style.background = '#f3f4f6'; e.currentTarget.style.color = '#374151'; e.currentTarget.style.borderColor = '#e5e7eb'; }}
                                        >
                                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"></path>
                                                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                            </svg>
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteCategory(category)}
                                            title="Delete category"
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                background: '#fff',
                                                color: '#9ca3af',
                                                border: '1px solid #e5e7eb',
                                                borderRadius: '6px',
                                                padding: '5px 8px',
                                                cursor: 'pointer',
                                                transition: 'all 0.15s ease',
                                            }}
                                            onMouseOver={(e) => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.borderColor = '#fecaca'; }}
                                            onMouseOut={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.color = '#9ca3af'; e.currentTarget.style.borderColor = '#e5e7eb'; }}
                                        >
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path>
                                            </svg>
                                        </button>
                                    </div>
                                </div>

                                {/* Template 165 rating slider */}
                                {isTemplate165 && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', padding: '8px 10px', background: '#f9fafb', borderRadius: '8px' }}>
                                        <span style={{ fontSize: '11px', fontWeight: 600, color: '#6b7280', minWidth: '50px' }}>Level</span>
                                        <input
                                            type="range"
                                            min="1"
                                            max="10"
                                            value={categoryRating}
                                            onChange={(e) => handleCategoryRatingChange(category, parseInt(e.target.value))}
                                            draggable={false}
                                            onMouseDown={stopSliderDrag}
                                            onPointerDown={stopSliderDrag}
                                            onTouchStart={stopSliderDrag}
                                            onDragStart={(e) => { e.preventDefault(); e.stopPropagation(); }}
                                            style={{
                                                flex: 1,
                                                height: '4px',
                                                borderRadius: '2px',
                                                outline: 'none',
                                                background: `linear-gradient(to right, #10B981 0%, #10B981 ${categoryPercent}%, #e5e7eb ${categoryPercent}%, #e5e7eb 100%)`,
                                                WebkitAppearance: 'none',
                                                cursor: 'pointer',
                                                accentColor: '#10B981',
                                            }}
                                        />
                                        <span style={{ fontSize: '11px', fontWeight: 600, color: '#10B981', minWidth: '90px', textAlign: 'right' }}>
                                            {categoryRating}/10 · {ratingToLevel(categoryPercent)}
                                        </span>
                                    </div>
                                )}

                                {/* Skill chips */}
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                    {categorySkills.map(({ skill, index }) => (
                                        <div key={index} style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            background: '#f0fdf4',
                                            border: '1px solid #d1fae5',
                                            borderRadius: '999px',
                                            padding: '5px 10px 5px 12px',
                                            fontSize: '12px',
                                            color: '#065f46',
                                            fontWeight: 500,
                                        }}>
                                            <span>{skill.name}</span>
                                            {!isTemplate165 && ratingToLevel(skill.rating) && (
                                                <span style={{
                                                    fontSize: '10px',
                                                    color: '#059669',
                                                    background: '#fff',
                                                    padding: '1px 6px',
                                                    borderRadius: '999px',
                                                    fontWeight: 600,
                                                }}>
                                                    {ratingToLevel(skill.rating)}
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveSkill(index)}
                                                title="Remove skill"
                                                style={{
                                                    background: 'none',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    color: '#10B981',
                                                    padding: '0',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    transition: 'color 0.15s ease',
                                                }}
                                                onMouseOver={(e) => (e.currentTarget.style.color = '#ef4444')}
                                                onMouseOut={(e) => (e.currentTarget.style.color = '#10B981')}
                                            >
                                                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* ─── Modal: Create / Edit Category ──────────────────────────────── */}
            {modalState.open && (
                <div
                    onClick={closeModal}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(15, 23, 42, 0.5)',
                        zIndex: 99999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px',
                        backdropFilter: 'blur(2px)',
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            background: '#fff',
                            borderRadius: '16px',
                            width: '100%',
                            maxWidth: '520px',
                            maxHeight: '90vh',
                            display: 'flex',
                            flexDirection: 'column',
                            boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
                            overflow: 'hidden',
                        }}
                    >
                        {/* Modal Header */}
                        <div style={{
                            padding: '18px 20px',
                            background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexShrink: 0,
                        }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                                    {modalState.mode === 'create' ? 'Add New Category' : 'Edit Category'}
                                </h3>
                                <p style={{ margin: '2px 0 0 0', fontSize: '12px', opacity: 0.9 }}>
                                    {modalState.mode === 'create'
                                        ? 'Create a new category and add skills to it'
                                        : 'Rename, add or remove skills from this category'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeModal}
                                style={{
                                    background: 'rgba(255,255,255,0.2)',
                                    border: 'none',
                                    borderRadius: '8px',
                                    width: '32px',
                                    height: '32px',
                                    color: '#fff',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                }}
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {/* Modal Body — scrollable */}
                        <div style={{ padding: '20px', overflowY: 'auto', flex: 1, minHeight: 0 }}>
                            {/* Category Name Input */}
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#374151', marginBottom: '6px' }}>
                                    Category Name {modalState.mode === 'create' && <span style={{ color: '#9ca3af', fontWeight: 400 }}>(optional — leave blank for "General Skills")</span>}
                                </label>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <input
                                        type="text"
                                        value={modalState.mode === 'create' ? addCategory : editCategoryName}
                                        onChange={(e) => {
                                            if (modalState.mode === 'create') {
                                                setAddCategory(e.target.value);
                                            } else {
                                                setEditCategoryName(e.target.value);
                                                setAddCategory(e.target.value);
                                            }
                                        }}
                                        placeholder="e.g., Programming Languages, Tools, Frameworks"
                                        style={{
                                            flex: 1,
                                            height: '40px',
                                            padding: '0 12px',
                                            border: '1px solid #d1d5db',
                                            borderRadius: '8px',
                                            fontSize: '13px',
                                            outline: 'none',
                                            transition: 'border-color 0.15s ease',
                                        }}
                                        onFocus={(e) => (e.target.style.borderColor = '#10B981')}
                                        onBlur={(e) => (e.target.style.borderColor = '#d1d5db')}
                                    />
                                    {modalState.mode === 'edit' && editCategoryName.trim() && editCategoryName.trim() !== modalState.category && (
                                        <button
                                            type="button"
                                            onClick={handleRenameCategory}
                                            style={{
                                                padding: '0 14px',
                                                background: '#10B981',
                                                color: '#fff',
                                                border: 'none',
                                                borderRadius: '8px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            Rename
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Skill Search & Add */}
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#374151', marginBottom: '6px' }}>
                                    Add Skills <span style={{ color: '#9ca3af', fontWeight: 400 }}>(search or type, separate with commas)</span>
                                </label>
                                <div style={{ position: 'relative' }} ref={searchRef}>
                                    <Search style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', width: '15px', height: '15px' }} />
                                    <input
                                        type="text"
                                        value={skillInput}
                                        onChange={(e) => { setSkillInput(e.target.value); setShowResults(true); }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                addSkillsFromInput(skillInput);
                                            }
                                        }}
                                        onFocus={() => setShowResults(true)}
                                        placeholder="Search and add skills..."
                                        style={{
                                            width: '100%',
                                            height: '40px',
                                            padding: '0 100px 0 36px',
                                            border: '1px solid #d1d5db',
                                            borderRadius: '8px',
                                            fontSize: '13px',
                                            outline: 'none',
                                            transition: 'border-color 0.15s ease',
                                        }}
                                        onBlur={(e) => (e.target.style.borderColor = '#d1d5db')}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => addSkillsFromInput(skillInput)}
                                        disabled={!skillInput.trim()}
                                        style={{
                                            position: 'absolute',
                                            right: '5px',
                                            top: '5px',
                                            height: '30px',
                                            padding: '0 14px',
                                            background: skillInput.trim() ? '#10B981' : '#d1d5db',
                                            color: '#fff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            fontSize: '12px',
                                            fontWeight: 700,
                                            cursor: skillInput.trim() ? 'pointer' : 'not-allowed',
                                        }}
                                    >
                                        Add
                                    </button>
                                    {showResults && searchResults.length > 0 && (
                                        <div style={{
                                            position: 'absolute',
                                            zIndex: 20,
                                            width: '100%',
                                            top: '100%',
                                            marginTop: '4px',
                                            background: '#fff',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: '8px',
                                            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                                            maxHeight: '200px',
                                            overflowY: 'auto',
                                        }}>
                                            {searchResults.map((s) => (
                                                <button
                                                    key={s.id}
                                                    type="button"
                                                    onMouseDown={(e) => { e.preventDefault(); addSkillsFromInput(s.name); }}
                                                    style={{
                                                        width: '100%',
                                                        textAlign: 'left',
                                                        padding: '8px 14px',
                                                        background: 'transparent',
                                                        border: 'none',
                                                        borderBottom: '1px solid #f3f4f6',
                                                        cursor: 'pointer',
                                                        fontSize: '13px',
                                                        color: '#374151',
                                                    }}
                                                    onMouseOver={(e) => (e.currentTarget.style.background = '#f0fdf4')}
                                                    onMouseOut={(e) => (e.currentTarget.style.background = 'transparent')}
                                                >
                                                    {s.name}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Skills in this category */}
                            {modalCategorySkills.length > 0 && (
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#374151', marginBottom: '8px' }}>
                                        Skills in this category ({modalCategorySkills.length})
                                    </label>
                                    <div style={{
                                        background: '#f9fafb',
                                        border: '1px solid #e5e7eb',
                                        borderRadius: '8px',
                                        padding: '10px',
                                        maxHeight: '200px',
                                        overflowY: 'auto',
                                    }}>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                            {modalCategorySkills.map(({ skill, index }) => (
                                                <div
                                                    key={index}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        gap: '8px',
                                                        padding: '8px 10px',
                                                        background: '#fff',
                                                        border: '1px solid #e5e7eb',
                                                        borderRadius: '8px',
                                                        fontSize: '13px',
                                                    }}
                                                >
                                                    <span style={{ color: '#111827', fontWeight: 500 }}>{skill.name}</span>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        {!isTemplate165 && (
                                                            <select
                                                                value={ratingToLevel(skill.rating)}
                                                                onChange={(e) => handleSkillLevelChange(index, e.target.value)}
                                                                style={{
                                                                    fontSize: '11px',
                                                                    border: '1px solid #d1d5db',
                                                                    borderRadius: '6px',
                                                                    padding: '3px 6px',
                                                                    background: '#fff',
                                                                    color: '#374151',
                                                                }}
                                                            >
                                                                <option value="">No level</option>
                                                                {LEVEL_OPTIONS.map((level) => (
                                                                    <option key={level} value={level}>{level}</option>
                                                                ))}
                                                            </select>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveSkill(index)}
                                                            title="Remove skill"
                                                            style={{
                                                                background: 'none',
                                                                border: 'none',
                                                                cursor: 'pointer',
                                                                color: '#9ca3af',
                                                                padding: '4px',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                borderRadius: '4px',
                                                                transition: 'color 0.15s ease, background 0.15s ease',
                                                            }}
                                                            onMouseOver={(e) => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.background = '#fef2f2'; }}
                                                            onMouseOut={(e) => { e.currentTarget.style.color = '#9ca3af'; e.currentTarget.style.background = 'transparent'; }}
                                                        >
                                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div style={{
                            padding: '14px 20px',
                            borderTop: '1px solid #e5e7eb',
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: '8px',
                            background: '#f9fafb',
                            flexShrink: 0,
                        }}>
                            <button
                                type="button"
                                onClick={closeModal}
                                style={{
                                    padding: '8px 16px',
                                    background: '#fff',
                                    color: '#374151',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '8px',
                                    fontSize: '13px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

interface GenericMultiEntrySectionProps {
    sectionType: Exclude<MultiEntrySectionType, 'skills'>;
    defaultOpen?: boolean;
}

const GenericMultiEntrySection: React.FC<GenericMultiEntrySectionProps> = ({ sectionType, defaultOpen = true }) => {
    const dispatch = useDispatch();
    const config = sectionConfig[sectionType];
    const experiences = useSelector(selectExperiences);
    const educations = useSelector(selectEducations);
    const projects = useSelector(selectProjects);
    const certifications = useSelector(selectCertifications);
    const publications = useSelector(selectPublications);
    const templateId = useSelector((state: RootState) => state.resumeEditor.templateId);
    const [generatingFields, setGeneratingFields] = useState<Record<string, boolean>>({});
    const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
    const [aiModalState, setAiModalState] = useState<{ isOpen: boolean; index: number | null; fieldName: string | null }>({
        isOpen: false,
        index: null,
        fieldName: null,
    });

    const entries = (() => {
        switch (sectionType) {
            case 'experience': return experiences;
            case 'education': return educations;
            case 'projects': return projects;
            case 'certifications': return certifications;
            case 'publications': return publications;
            default: return [];
        }
    })();

    // Sort entries for display to match the resume preview order.
    // For experiences on generic templates (not t201/t202/t204): is_current first, then newest start_date.
    // Track original Redux indices so update/delete/reorder/AI operations target the correct items.
    const sortedIndexedEntries: Array<{ entry: Record<string, unknown>; originalIndex: number }> = (() => {
        const indexed = entries.map((entry, i) => ({ entry: entry as Record<string, unknown>, originalIndex: i }));
        const tid = Number(templateId);
        const isUserOrderTemplate = tid === 201 || tid === 202 || tid === 204 || tid === 169;
        if (sectionType === 'experience' && !isUserOrderTemplate) {
            return [...indexed].sort((a, b) => {
                const aExp = a.entry as unknown as Experience;
                const bExp = b.entry as unknown as Experience;
                if (aExp.is_current && !bExp.is_current) return -1;
                if (!aExp.is_current && bExp.is_current) return 1;
                const aDate = aExp.start_date ? new Date(aExp.start_date).getTime() : 0;
                const bDate = bExp.start_date ? new Date(bExp.start_date).getTime() : 0;
                return bDate - aDate;
            });
        }
        return indexed;
    })();

    const handleAiMagic = async (index: number, fieldName: string, userInstruction?: string) => {
        if (fieldName !== 'description') return;
        if (sectionType !== 'experience' && sectionType !== 'projects' && sectionType !== 'education') return;
        const entry = entries[index] as Record<string, any>;
        const trimmedDescription = ((entry.description as string) || '').trim();
        const trimmedInstruction = (userInstruction || '').trim();
        const effectiveDescription = trimmedDescription || trimmedInstruction;
        const effectiveInstruction = trimmedDescription ? trimmedInstruction : undefined;

        if (!effectiveDescription) {
            alert('Please enter description text in the section, or type your prompt in the AI popup.');
            return;
        }
        const fieldKey = `${index}-${fieldName}`;
        setGeneratingFields(prev => ({ ...prev, [fieldKey]: true }));
        try {
            const clerkToken = await window.Clerk?.session?.getToken();
            if (!clerkToken) throw new Error('Authentication required');
            const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
            const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;
            let response: Response;
            if (sectionType === 'experience') {
                const expEntry = entry as Experience;
                response = await fetch(`${API_URL}/resume-builder/ai/improve-experience`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${clerkToken}` }, body: JSON.stringify({ description: effectiveDescription, role: expEntry.role, company: expEntry.company, user_instruction: effectiveInstruction }) });
            } else if (sectionType === 'education') {
                const eduEntry = entry as Education;
                response = await fetch(`${API_URL}/resume-builder/ai/improve-education`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${clerkToken}` }, body: JSON.stringify({ description: effectiveDescription, degree: eduEntry.degree, institution: eduEntry.institution, user_instruction: effectiveInstruction }) });
            } else {
                const projEntry = entry as Project;
                response = await fetch(`${API_URL}/resume-builder/ai/improve-project`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${clerkToken}` }, body: JSON.stringify({ description: effectiveDescription, project_name: projEntry.name, user_instruction: effectiveInstruction }) });
            }
            if (!response.ok) { const err = await response.json(); throw new Error(err.message || 'Failed'); }
            const data = await response.json();
            if (sectionType === 'experience' && data.success && data.data?.improved_experience) {
                handleUpdate(index, fieldName, normalizeAiDescriptionToBullets(data.data.improved_experience));
            }
            else if (sectionType === 'education' && data.success && data.data?.improved_education) {
                handleUpdate(index, fieldName, normalizeAiDescriptionToBullets(data.data.improved_education));
            }
            else if (sectionType === 'projects' && data.success && data.data?.improved_project) {
                handleUpdate(index, fieldName, normalizeAiDescriptionToBullets(data.data.improved_project));
            }
            else throw new Error('Invalid response from server');
        } catch (err: any) {
            alert(err.message || 'Failed to improve description');
        } finally {
            setGeneratingFields(prev => ({ ...prev, [fieldKey]: false }));
        }
    };

    const openAiInstructionModal = (index: number, fieldName: string) => {
        setAiModalState({ isOpen: true, index, fieldName });
    };

    const handleAdd = () => {
        const newEntry = { ...config.emptyEntry };

        switch (sectionType) {
            case 'experience': {
                const next = [...experiences, newEntry as unknown as Experience];
                dispatch(setExperiences(next));
                break;
            }
            case 'education': {
                const next = [...educations, newEntry as unknown as Education];
                dispatch(setEducations(next));
                break;
            }
            case 'projects': {
                const next = [...projects, newEntry as unknown as Project];
                dispatch(setProjects(next));
                break;
            }
            case 'certifications': {
                const next = [...certifications, newEntry as unknown as Certification];
                dispatch(setCertifications(next));
                break;
            }
            case 'publications': {
                const next = [...publications, newEntry as unknown as Publication];
                dispatch(setPublications(next));
                break;
            }
        }
    };

    const handleUpdate = (index: number, field: string, value: unknown) => {
        const data = { [field]: value };

        switch (sectionType) {
            case 'experience': {
                const next = [...experiences];
                if (!next[index]) break;
                next[index] = { ...next[index], ...(data as Partial<Experience>) };
                dispatch(setExperiences(next));
                break;
            }
            case 'education': {
                const next = [...educations];
                if (!next[index]) break;
                next[index] = { ...next[index], ...(data as Partial<Education>) };
                dispatch(setEducations(next));
                break;
            }
            case 'projects': {
                const next = [...projects];
                if (!next[index]) break;
                next[index] = { ...next[index], ...(data as Partial<Project>) };
                dispatch(setProjects(next));
                break;
            }
            case 'certifications': {
                const next = [...certifications];
                if (!next[index]) break;
                next[index] = { ...next[index], ...(data as Partial<Certification>) };
                dispatch(setCertifications(next));
                break;
            }
            case 'publications': {
                const next = [...publications];
                if (!next[index]) break;
                next[index] = { ...next[index], ...(data as Partial<Publication>) };
                dispatch(setPublications(next));
                break;
            }
        }
    };

    const handleRemove = (index: number) => {
        switch (sectionType) {
            case 'experience': {
                const next = experiences.filter((_, i) => i !== index);
                dispatch(setExperiences(next));
                break;
            }
            case 'education': {
                const next = educations.filter((_, i) => i !== index);
                dispatch(setEducations(next));
                break;
            }
            case 'projects': {
                const next = projects.filter((_, i) => i !== index);
                dispatch(setProjects(next));
                break;
            }
            case 'certifications': {
                const next = certifications.filter((_, i) => i !== index);
                dispatch(setCertifications(next));
                break;
            }
            case 'publications': {
                const next = publications.filter((_, i) => i !== index);
                dispatch(setPublications(next));
                break;
            }
        }
    };

    const handleReorder = (sourceIndex: number, targetIndex: number) => {
        if (sourceIndex === targetIndex || sourceIndex < 0 || targetIndex < 0) return;

        const reordered = [...entries];
        const [moved] = reordered.splice(sourceIndex, 1);
        reordered.splice(targetIndex, 0, moved);

        switch (sectionType) {
            case 'experience':
                dispatch(setExperiences(reordered as Experience[]));
                break;
            case 'education':
                dispatch(setEducations(reordered as Education[]));
                break;
            case 'projects':
                dispatch(setProjects(reordered as Project[]));
                break;
            case 'certifications':
                dispatch(setCertifications(reordered as Certification[]));
                break;
            case 'publications':
                dispatch(setPublications(reordered as Publication[]));
                break;
        }
    };

    const addButtonText = { experience: 'Add Experience', education: 'Add Education', projects: 'Add Project', certifications: 'Add Certification', publications: 'Add Publication' }[sectionType] || 'Add';

    return (
        <>
            <CollapsibleSection
                title={config.title}
                icon={config.icon}
                defaultOpen={defaultOpen}
                onAdd={handleAdd}
                addButtonText={addButtonText}
                helperText="Reorder items by dragging the handle or using the up/down arrows on each card."
            >
                {sortedIndexedEntries.length === 0 ? (
                    <p style={{ color: '#9ca3af', fontSize: '14px', textAlign: 'center', padding: '20px', background: '#f9fafb', borderRadius: '8px', margin: 0 }}>
                        No {config.title.toLowerCase()} added yet. Click the button above to add one.
                    </p>
                ) : (
                    sortedIndexedEntries.map(({ entry, originalIndex }, displayIndex) => (
                        <EntryForm
                            key={(entry as any).id || originalIndex}
                            fields={config.fields}
                            entry={entry}
                            index={originalIndex}
                            onUpdate={handleUpdate}
                            onRemove={handleRemove}
                            getEntryTitle={config.getEntryTitle}
                            onAiMagic={(sectionType === 'experience' || sectionType === 'projects' || sectionType === 'education') ? openAiInstructionModal : undefined}
                            generatingFields={generatingFields}
                            isDragging={draggingIndex === originalIndex}
                            onDragStart={() => setDraggingIndex(originalIndex)}
                            onDragEnd={() => setDraggingIndex(null)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                                if (draggingIndex !== null) {
                                    handleReorder(draggingIndex, originalIndex);
                                }
                                setDraggingIndex(null);
                            }}
                            canMoveUp={displayIndex > 0}
                            canMoveDown={displayIndex < sortedIndexedEntries.length - 1}
                            onMoveUp={() => handleReorder(originalIndex, sortedIndexedEntries[displayIndex - 1]?.originalIndex ?? originalIndex)}
                            onMoveDown={() => handleReorder(originalIndex, sortedIndexedEntries[displayIndex + 1]?.originalIndex ?? originalIndex)}
                        />
                    ))
                )}
            </CollapsibleSection>

            <AiInstructionModal
                isOpen={aiModalState.isOpen}
                title="AI Magic"
                isSubmitting={
                    aiModalState.index !== null && aiModalState.fieldName !== null
                        ? Boolean(generatingFields[`${aiModalState.index}-${aiModalState.fieldName}`])
                        : false
                }
                onClose={() => setAiModalState({ isOpen: false, index: null, fieldName: null })}
                onUseDefault={async () => {
                    if (aiModalState.index === null || !aiModalState.fieldName) return;
                    const idx = aiModalState.index;
                    const fieldName = aiModalState.fieldName;
                    setAiModalState({ isOpen: false, index: null, fieldName: null });
                    await handleAiMagic(idx, fieldName);
                }}
                onAskAi={async (instruction) => {
                    if (aiModalState.index === null || !aiModalState.fieldName) return;
                    const idx = aiModalState.index;
                    const fieldName = aiModalState.fieldName;
                    setAiModalState({ isOpen: false, index: null, fieldName: null });
                    await handleAiMagic(idx, fieldName, instruction);
                }}
            />
        </>
    );
};

const MultiEntrySection: React.FC<MultiEntrySectionProps> = ({ sectionType, defaultOpen = true }) => {
    if (sectionType === 'skills') return <SkillsSection defaultOpen={defaultOpen} />;
    return <GenericMultiEntrySection sectionType={sectionType} defaultOpen={defaultOpen} />;
};

export default MultiEntrySection;
