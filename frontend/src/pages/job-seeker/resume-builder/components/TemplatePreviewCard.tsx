import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { ResumeTemplate } from '../api/resumeBuilderApi';
import { useTemplateRenderer } from '../hooks/useTemplateRenderer';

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
    const badge = getTemplateTypeBadge(template.template_type);

    // Use the same renderer as TemplateSelection page — fills all placeholders with persona sample data
    const { renderedHtml } = useTemplateRenderer(
        template.html_code || null,
        null,
        undefined,
        template.template_type,
    );

    return (
        <div className="group bg-white rounded-xl p-4 border border-gray-100 shadow-sm hover:shadow-lg transition-all flex flex-col pt-5">
            {/* Header area containing template name and badge */}
            <div className="flex justify-between items-start mb-3">
                <h3 className="font-bold text-gray-900 truncate pr-2 text-lg leading-tight">
                    {template.template_name || 'Template'}
                </h3>
                <span
                    className="px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase shrink-0"
                    style={{ backgroundColor: badge.bgColor, color: badge.textColor }}
                >
                    {badge.label}
                </span>
            </div>

            {/* Preview Container — uses useTemplateRenderer for rich persona-based preview */}
            <div className="relative rounded-lg overflow-hidden bg-white mb-4 border border-gray-200 shadow-sm flex-grow" style={{ minHeight: '320px' }}>
                <div className="absolute inset-0 bg-white overflow-hidden">
                    <iframe
                        srcDoc={renderedHtml}
                        title={template.template_name}
                        sandbox="allow-same-origin"
                        className="absolute top-0 left-0 border-none bg-white origin-top-left pointer-events-none"
                        style={{
                            width: '793px',
                            height: '1122px',
                            transformOrigin: 'top left',
                        }}
                        onLoad={(e) => {
                            const iframe = e.target as HTMLIFrameElement;
                            const container = iframe.parentElement;
                            if (container) {
                                // Scale to fill full width of the container; overflow on height is hidden
                                const scale = container.clientWidth / 793;
                                iframe.style.transform = `scale(${scale})`;
                            }
                        }}
                    />
                </div>

                {/* Overlay on Hover */}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors"></div>
            </div>

            {/* Action Button */}
            <div className="flex justify-center w-full">
                <button
                    onClick={() => navigate('/resume-builder/templates')}
                    className="w-full bg-[#00A36C] text-white px-8 py-2.5 rounded-full text-sm md:text-base font-bold shadow-md hover:bg-[#008f5d] transition-colors"
                >
                    Use Template
                </button>
            </div>
        </div>
    );
};

export default TemplatePreviewCard;
