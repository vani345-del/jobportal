import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { RootState } from '../../../../store';
import { setSelectedTemplate } from '../../../../store/slices/resume-builder/templatesSlice';
import type { ResumeTemplate } from '../api/resumeBuilderApi';
import { useTemplateRenderer } from '../hooks/useTemplateRenderer';
import { TEMPLATE_TYPE_CANONICAL_ORDERS } from '../utils/sampleData';

interface TemplatePreviewCardProps {
    template: ResumeTemplate;
}

const getTemplateTypeBadge = (templateType: string): { label: string; bgColor: string; textColor: string } => {
    const type = (templateType || '').toLowerCase();
    if (type === 'modern' || type.includes('modern')) {
        return { label: 'MODERN', bgColor: '#e0fbf1', textColor: '#10b981' };
    }
    if (type === 'classic' || type.includes('classic')) {
        return { label: 'CLASSIC', bgColor: '#e0fbf1', textColor: '#10b981' };
    }
    return { label: templateType?.toUpperCase() || 'STANDARD', bgColor: '#F3F4F6', textColor: '#374151' };
};

const TemplatePreviewCard: React.FC<TemplatePreviewCardProps> = ({ template }) => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { isSignedIn } = useAuth();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const badge = getTemplateTypeBadge(template.template_type);
    const resumeBuilderTemplatePath = '/resume-builder/templates';

    // Use the same renderer as TemplateSelection page — fills all placeholders with persona sample data.
    // Apply the canonical section order for this template type so sections are shown in the correct
    // position (e.g. for 'professional': Summary → Skills → Experience → Projects → Education → …).
    const sectionOrder = TEMPLATE_TYPE_CANONICAL_ORDERS[template.template_type] ?? [];

    const { renderedHtml } = useTemplateRenderer(
        template.html_code || null,
        null,
        undefined,
        template.template_type,
        [],           // hiddenSections — none hidden in preview
        sectionOrder, // enforce canonical section order for this template type
    );

    return (
        <div className="group relative bg-white border border-gray-200 shadow-sm hover:shadow-lg transition-all flex flex-col overflow-hidden w-full" style={{ aspectRatio: '793 / 1122' }}>

            {/* Preview Container with Padding */}
            <div className="absolute inset-0 bg-white overflow-hidden p-4">
                <iframe
                    srcDoc={renderedHtml}
                    title={template.template_name}
                    sandbox="allow-scripts"
                    scrolling="no"
                    className="absolute border-none bg-white origin-top-left pointer-events-none"
                    style={{
                        width: '793px',
                        height: '1122px',
                        transformOrigin: 'top left',
                        overflow: 'hidden',
                        top: '16px',
                        left: '16px',
                    }}
                    onLoad={(e) => {
                        const iframe = e.target as HTMLIFrameElement;
                        const container = iframe.parentElement;
                        if (container) {
                            // Account for 16px padding on each side (32px total)
                            const availableWidth = container.clientWidth - 32;
                            const scale = availableWidth / 793;
                            iframe.style.transform = `scale(${scale})`;
                        }
                    }}
                />
            </div>

            {/* Overlay on Hover */}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors pointer-events-none"></div>

            {/* Badges Floating Top Right */}
            <div className="absolute top-4 right-4 z-10">
                <span
                    className="px-4 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase shadow-sm"
                    style={{ backgroundColor: badge.bgColor, color: badge.textColor }}
                >
                    {badge.label}
                </span>
            </div>

            {/* Action Button Floating Bottom */}
            <div className="absolute bottom-6 left-0 right-0 flex justify-center w-full z-10 px-8">
                <button
                    onClick={() => {
                        if (agentManaged?.isManagedByAgent) {
                            return;
                        }
                        if (!isSignedIn) {
                            navigate(`/login?redirect=${encodeURIComponent(resumeBuilderTemplatePath)}`);
                            return;
                        }

                        dispatch(setSelectedTemplate(template.id));
                        navigate(resumeBuilderTemplatePath);
                    }}
                    className={`w-full px-8 py-3 rounded-full text-sm md:text-base font-bold shadow-lg shadow-black/20 transition-all ${agentManaged?.isManagedByAgent ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none opacity-50' : 'bg-[#00A36C] text-white hover:bg-[#008f5d] hover:scale-105'}`}
                >
                    {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Use Template'}
                </button>
            </div>
        </div>
    );
};

export default TemplatePreviewCard;
