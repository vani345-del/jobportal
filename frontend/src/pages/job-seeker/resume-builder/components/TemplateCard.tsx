import React from 'react';
import type { ResumeTemplate } from '../api/resumeBuilderApi';

interface TemplateCardProps {
    template: ResumeTemplate;
    isSelected?: boolean;
    isDefault?: boolean;
    onClick: (templateId: number) => void;
    previewHtml?: string;
}

/**
 * Returns the display label for a template type
 */
const getTemplateTypeBadge = (templateType: string): { label: string; bgColor: string; textColor: string; outline?: boolean } => {
    const type = (templateType || '').toLowerCase();
    if (type === 'modern' || type.includes('modern')) {
        // Modern looks like it has a very light cyan/green bg and green text
        return { label: 'MODERN', bgColor: '#e0fbf1', textColor: '#10b981' };
    }
    if (type === 'classic' || type.includes('classic')) {
        // Classic has similar a very light bg
        return { label: 'CLASSIC', bgColor: '#e0fbf1', textColor: '#10b981' };
    }
    // Default badge for other types
    return { label: templateType?.toUpperCase() || 'STANDARD', bgColor: '#F3F4F6', textColor: '#374151' };
};

const TemplateCard: React.FC<TemplateCardProps> = ({ template, isSelected = false, isDefault = false, onClick, previewHtml }) => {
    const badge = getTemplateTypeBadge(template.template_type);

    return (
        <div
            onClick={() => onClick(template.id)}
            className={`cursor-pointer p-4 transition-all w-full border-b border-gray-200 last:border-b-0 ${isSelected
                    ? 'border-2 border-[#10B981] rounded-md shadow-sm relative z-10'
                    : 'border-x-0 border-t-0 hover:bg-gray-50'
                }`}
        >
            <div className="flex items-center gap-3 mb-2">
                <h3 className={`text-[18px] font-bold m-0 ${isSelected ? 'text-[#10B981]' : 'text-gray-900'}`}>
                    {template.template_name}
                </h3>
                <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase"
                    style={{ backgroundColor: badge.bgColor, color: badge.textColor }}
                >
                    {badge.label}
                </span>
                {isDefault && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-emerald-100 text-emerald-700">
                        DEFAULT
                    </span>
                )}
            </div>

            <p className={`text-[14px] leading-relaxed ${isSelected ? 'text-[#10B981] mb-0' : 'text-gray-500 mb-3'}`}>
                {template.description}
            </p>

            {!isSelected && (
                <button
                    className="flex md:hidden items-center gap-1.5 text-[13px] font-semibold text-[#10B981] hover:text-[#059669] transition-colors"
                    onClick={(e) => {
                        e.stopPropagation();
                        onClick(template.id);
                    }}
                >
                    {/* The preview icon from the design looks like a document with a fold */}
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                    Preview
                </button>
            )}

            {isSelected && previewHtml && (
                <div className="md:hidden mt-4 w-full aspect-[793/1122] rounded-md relative overflow-hidden bg-white border border-gray-200 shadow-sm pointer-events-none">
                    <iframe
                        srcDoc={previewHtml}
                        title={template.template_name}
                        sandbox="allow-same-origin allow-scripts"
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
                                const scale = container.clientWidth / 793;
                                iframe.style.transform = `scale(${scale})`;
                            }
                            // Re-calculate on resize
                            window.addEventListener('resize', () => {
                                if (container) {
                                    const newScale = container.clientWidth / 793;
                                    iframe.style.transform = `scale(${newScale})`;
                                }
                            });
                        }}
                    />
                </div>
            )}
        </div>
    );
};

export default TemplateCard;

