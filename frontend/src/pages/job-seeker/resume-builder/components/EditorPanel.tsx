import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import SectionForm from './SectionForm';
import MultiEntrySection from './MultiEntrySection';
import {
    selectHiddenSections,
    selectSectionOrder,
    selectTemplateHtml,
    hideSection,
    showSection,
    setSectionOrder,
    addUserSection,
} from '../../../../store/slices/resume-builder/editorSlice';
import { isSectionInTemplate } from '../utils/templateParser';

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
    const sectionOrder = useSelector(selectSectionOrder);
    const templateHtml = useSelector(selectTemplateHtml);
    const [draggingKey, setDraggingKey] = useState<string | null>(null);
    const [dragOverKey, setDragOverKey] = useState<string | null>(null);

    const handleHide = (key: string) => dispatch(hideSection(key));
    const handleShow = (key: string) => dispatch(showSection(key));
    const handleReorder = (sourceKey: string, targetKey: string) => {
        if (!sourceKey || !targetKey || sourceKey === targetKey) return;

        const nextOrder = [...sectionOrder];
        const sourceIndex = nextOrder.indexOf(sourceKey);
        const targetIndex = nextOrder.indexOf(targetKey);
        if (sourceIndex === -1 || targetIndex === -1) return;

        nextOrder.splice(sourceIndex, 1);
        nextOrder.splice(targetIndex, 0, sourceKey);
        dispatch(setSectionOrder(nextOrder));
    };

    const isHidden = (key: string) => hiddenSections.includes(key);

    // Check if a section is custom (not in the template)
    const isCustomSection = (key: string): boolean => {
        if (!templateHtml) return false;
        return !isSectionInTemplate(templateHtml, key);
    };

    // Sections that are currently hidden (for the restore UI)
    const currentlyHidden = DELETABLE_SECTIONS.filter(s => isHidden(s.key));

    // Sections not in the template AND not already in sectionOrder — available to add
    const sectionsNotInTemplate = DELETABLE_SECTIONS.filter(s => {
        if (!templateHtml) return false;
        const notInTemplate = !isSectionInTemplate(templateHtml, s.key);
        const notInOrder = !sectionOrder.includes(s.key);
        const notHidden = !hiddenSections.includes(s.key);
        return notInTemplate && notInOrder && notHidden;
    });

    // Add a section not in the template — appends to sectionOrder AND registers as user-added
    // so it survives future template switches.
    const handleAddCustomSection = (key: string) => {
        dispatch(addUserSection(key));
    };

    const renderSection = (key: string) => {
        if (isHidden(key)) return null;

        const labelMap: Record<string, string> = {
            summary: 'Summary',
            skills: 'Skills',
            experiences: 'Work Experience',
            educations: 'Education',
            projects: 'Projects',
            certifications: 'Certifications',
            publications: 'Publications',
        };

        const renderMap: Record<string, React.ReactNode> = {
            summary: <SectionForm sectionType="summary" defaultOpen={true} />,
            skills: <MultiEntrySection sectionType="skills" defaultOpen={true} />,
            experiences: <MultiEntrySection sectionType="experience" defaultOpen={true} />,
            educations: <MultiEntrySection sectionType="education" defaultOpen={true} />,
            projects: <MultiEntrySection sectionType="projects" defaultOpen={false} />,
            certifications: <MultiEntrySection sectionType="certifications" defaultOpen={false} />,
            publications: <MultiEntrySection sectionType="publications" defaultOpen={false} />,
        };

        const isCustom = isCustomSection(key);

        return (
            <div
                key={key}
                draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDraggingKey(key); }}
                onDragEnd={() => { setDraggingKey(null); setDragOverKey(null); }}
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (dragOverKey !== key) setDragOverKey(key); }}
                onDragEnter={(e) => { e.preventDefault(); setDragOverKey(key); }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverKey(null); }}
                onDrop={(e) => {
                    e.preventDefault();
                    if (draggingKey && draggingKey !== key) {
                        handleReorder(draggingKey, key);
                    }
                    setDraggingKey(null);
                    setDragOverKey(null);
                }}
                style={{
                    border: dragOverKey === key && draggingKey !== key
                        ? '2px dashed #10B981'
                        : draggingKey === key
                            ? '2px dashed #6b7280'
                            : '2px dashed transparent',
                    borderRadius: '10px',
                    padding: '4px 6px 0',
                    marginBottom: '8px',
                    transition: 'border-color 0.15s ease, opacity 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease',
                    opacity: draggingKey === key ? 0.45 : 1,
                    transform: dragOverKey === key && draggingKey !== key ? 'translateY(-2px)' : 'none',
                    boxShadow: dragOverKey === key && draggingKey !== key ? '0 4px 16px rgba(16,185,129,0.18)' : 'none',
                    background: dragOverKey === key && draggingKey !== key ? 'rgba(16,185,129,0.04)' : 'transparent',
                    position: 'relative',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                    <div
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            color: '#6b7280',
                            fontSize: '12px',
                            cursor: 'grab',
                            userSelect: 'none',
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
                        <span>Drag {labelMap[key]}</span>
                        {isCustom && (
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    padding: '2px 6px',
                                    background: '#fef3c7',
                                    color: '#92400e',
                                    borderRadius: '4px',
                                    fontSize: '10px',
                                    fontWeight: 600,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                                title="This section is not in the selected template but will be included in preview and download"
                            >
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                                Custom
                            </span>
                        )}
                    </div>

                    <SectionDeleteButton sectionKey={key} sectionLabel={labelMap[key]} onHide={handleHide} />
                </div>

                {renderMap[key]}
            </div>
        );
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

            {sectionOrder.map((key) => renderSection(key))}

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

            {/* Add sections not in template */}
            {sectionsNotInTemplate.length > 0 && (
                <div style={{
                    marginTop: '16px',
                    padding: '12px 16px',
                    border: '1px dashed #a7f3d0',
                    borderRadius: '12px',
                    background: '#f0fdf4',
                }}>
                    <div style={{ fontSize: '12px', color: '#059669', marginBottom: '4px', fontWeight: 600 }}>
                        ➕ Add optional sections
                    </div>
                    <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '8px' }}>
                        These sections aren't in your template but you can add them — they'll appear in the preview and download.
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {sectionsNotInTemplate.map(s => (
                            <button
                                key={s.key}
                                type="button"
                                onClick={() => handleAddCustomSection(s.key)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '4px 12px',
                                    background: '#fff',
                                    border: '1px solid #a7f3d0',
                                    borderRadius: '6px',
                                    fontSize: '12px',
                                    fontWeight: 500,
                                    color: '#059669',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                }}
                                onMouseOver={(e) => {
                                    e.currentTarget.style.borderColor = '#10B981';
                                    e.currentTarget.style.background = '#ecfdf5';
                                }}
                                onMouseOut={(e) => {
                                    e.currentTarget.style.borderColor = '#a7f3d0';
                                    e.currentTarget.style.background = '#fff';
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
