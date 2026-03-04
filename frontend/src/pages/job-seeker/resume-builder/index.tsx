/**
 * Resume Builder Module
 * 
 * This module provides a dynamic, database-driven resume builder with:
 * - Template selection from database-stored templates
 * - Real-time preview with live updates
 * - Full-featured editor with undo/redo
 * - PDF/DOCX download functionality
 */

// Main landing page (Resume Manager) - located at parent level for route organization
export { default as ResumeBuilder } from '../ResumeBuilder';

// Page components
export { default as TemplateSelection } from './TemplateSelection';
export { default as ResumeEditor } from './ResumeEditor';
export { default as ResumeSuccess } from './ResumeSuccess';
export { default as ResumeDirectory } from './ResumeDirectory';

// API
export * from './api/resumeBuilderApi';

// Hooks
export * from './hooks/useTemplateRenderer';
export * from './hooks/useAutoSave';
export * from './hooks/useEditHistory';
export * from './hooks/useCompletenessCalculator';

// Components
export * from './components';

// Types
export * from './types';
