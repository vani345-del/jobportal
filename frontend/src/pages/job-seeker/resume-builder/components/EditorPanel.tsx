import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import SectionForm from './SectionForm';
import MultiEntrySection from './MultiEntrySection';
import {
    selectHiddenSections,
    hideSection,
    showSection,
} from '../../../../store/slices/resume-builder/editorSlice';

/**
 * EditorPanel Component
 * 
 * Composes all resume form sections in the correct order:
 * 1. Personal Information
 * 2. Summary
 * 3. Work Experience
 * 4. Education
 * 5. Skills
 * 6. Projects
 * 7. Certifications
 * 8. Publications
 * 
 * Supports hiding/deleting sections and restoring them.
 */

/** Sections that can be hidden by the user */
const DELETABLE_SECTIONS = [
    { key: 'summary', label: 'Summary' },
    { key: 'experiences', label: 'Work Experience' },
    { key: 'educations', label: 'Education' },
    { key: 'skills', label: 'Skills' },
    { key: 'projects', label: 'Projects' },
    { key: 'certifications', label: 'Certifications' },
    { key: 'publications', label: 'Publications' },
];

/** Trash-icon button to hide a section — shows inline confirmation */
const SectionDeleteButton: React.FC<{
    sectionKey: string;
    sectionLabel: string;
    onHide: (key: string) => void;
}> = ({ sectionKey, sectionLabel, onHide }) => {
    const [showConfirm, setShowConfirm] = useState(false);

    if (showConfirm) {
        return (
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 14px',
                marginBottom: '6px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '10px',
                fontSize: '13px',
                color: '#991b1b',
            }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span style={{ fontWeight: 500, flex: 1 }}>Remove <strong>{sectionLabel}</strong>?</span>
                <button
                    type="button"
                    onClick={() => { onHide(sectionKey); setShowConfirm(false); }}
                    style={{
                        padding: '4px 14px',
                        background: '#ef4444',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'background 0.15s',
                    }}
                    onMouseOver={(e) => { e.currentTarget.style.background = '#dc2626'; }}
                    onMouseOut={(e) => { e.currentTarget.style.background = '#ef4444'; }}
                >
                    Yes, Remove
                </button>
                <button
                    type="button"
                    onClick={() => setShowConfirm(false)}
                    style={{
                        padding: '4px 14px',
                        background: '#fff',
                        color: '#6b7280',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'background 0.15s',
                    }}
                    onMouseOver={(e) => { e.currentTarget.style.background = '#f9fafb'; }}
                    onMouseOut={(e) => { e.currentTarget.style.background = '#fff'; }}
                >
                    Cancel
                </button>
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '2px' }}>
            <button
                type="button"
                onClick={() => setShowConfirm(true)}
                title={`Remove ${sectionLabel} from resume`}
                style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 10px',
                    border: 'none',
                    borderRadius: '6px',
                    background: 'transparent',
                    color: '#9ca3af',
                    fontSize: '12px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                }}
                onMouseOver={(e) => {
                    e.currentTarget.style.background = '#fef2f2';
                    e.currentTarget.style.color = '#ef4444';
                }}
                onMouseOut={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = '#9ca3af';
                }}
            >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Remove
            </button>
        </div>
    );
};

const EditorPanel: React.FC = () => {
    const dispatch = useDispatch();
    const hiddenSections = useSelector(selectHiddenSections);

    const handleHide = (key: string) => dispatch(hideSection(key));
    const handleShow = (key: string) => dispatch(showSection(key));

    const isHidden = (key: string) => hiddenSections.includes(key);

    // Sections that are currently hidden (for the restore UI)
    const currentlyHidden = DELETABLE_SECTIONS.filter(s => isHidden(s.key));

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
            {/* Responsive padding for mobile */}
            <style>
                {`
                    @media (max-width: 767px) {
                        .editor-panel-container {
                            padding: 16px !important;
                        }
                    }
                `}
            </style>
            {/* Personal Information Section (always shown) */}
            <SectionForm sectionType="personalInfo" defaultOpen={true} />

            {/* Summary Section */}
            {!isHidden('summary') && (
                <div>
                    <SectionDeleteButton sectionKey="summary" sectionLabel="Summary" onHide={handleHide} />
                    <SectionForm sectionType="summary" defaultOpen={true} />
                </div>
            )}

            {/* Skills Section */}
            {!isHidden('skills') && (
                <div>
                    <SectionDeleteButton sectionKey="skills" sectionLabel="Skills" onHide={handleHide} />
                    <MultiEntrySection sectionType="skills" defaultOpen={true} />
                </div>
            )}

            {/* Work Experience Section */}
            {!isHidden('experiences') && (
                <div>
                    <SectionDeleteButton sectionKey="experiences" sectionLabel="Work Experience" onHide={handleHide} />
                    <MultiEntrySection sectionType="experience" defaultOpen={true} />
                </div>
            )}

            {/* Education Section */}
            {!isHidden('educations') && (
                <div>
                    <SectionDeleteButton sectionKey="educations" sectionLabel="Education" onHide={handleHide} />
                    <MultiEntrySection sectionType="education" defaultOpen={true} />
                </div>
            )}

            {/* Projects Section */}
            {!isHidden('projects') && (
                <div>
                    <SectionDeleteButton sectionKey="projects" sectionLabel="Projects" onHide={handleHide} />
                    <MultiEntrySection sectionType="projects" defaultOpen={false} />
                </div>
            )}

            {/* Certifications Section */}
            {!isHidden('certifications') && (
                <div>
                    <SectionDeleteButton sectionKey="certifications" sectionLabel="Certifications" onHide={handleHide} />
                    <MultiEntrySection sectionType="certifications" defaultOpen={false} />
                </div>
            )}

            {/* Publications Section */}
            {!isHidden('publications') && (
                <div>
                    <SectionDeleteButton sectionKey="publications" sectionLabel="Publications" onHide={handleHide} />
                    <MultiEntrySection sectionType="publications" defaultOpen={false} />
                </div>
            )}

            {/* Restore Deleted Sections */}
            {currentlyHidden.length > 0 && (
                <div style={{
                    marginTop: '16px',
                    padding: '12px 16px',
                    border: '1px dashed #d1d5db',
                    borderRadius: '12px',
                    background: '#f9fafb',
                }}>
                    <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '8px' }}>
                        Deleted sections — click to re-add:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {currentlyHidden.map(s => (
                            <button
                                key={s.key}
                                type="button"
                                onClick={() => handleShow(s.key)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '4px 12px',
                                    background: '#fff',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '6px',
                                    fontSize: '12px',
                                    fontWeight: 500,
                                    color: '#374151',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                }}
                                onMouseOver={(e) => {
                                    e.currentTarget.style.borderColor = '#10B981';
                                    e.currentTarget.style.color = '#10B981';
                                }}
                                onMouseOut={(e) => {
                                    e.currentTarget.style.borderColor = '#d1d5db';
                                    e.currentTarget.style.color = '#374151';
                                }}
                            >
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                                </svg>
                                {s.label}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default EditorPanel;
