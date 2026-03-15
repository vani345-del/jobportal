import { useNavigate } from 'react-router-dom';
import { MoreVertical, FileText, FilePlus } from 'lucide-react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import type { DashboardCareerDoc } from '../types';

dayjs.extend(relativeTime);

function formatDate(dateStr?: string): string | null {
    if (!dateStr) return null;
    const d = dayjs(dateStr);
    if (!d.isValid()) return null;
    return `Updated ${d.format('DD MMM YY')}`;
}

/* ── Placeholder card for new users ─────────────────────────── */
export function CareerDocPlaceholderCard({
    type,
}: {
    type: 'resume' | 'cover-letter';
}) {
    const navigate = useNavigate();
    const isResume = type === 'resume';
    const label = isResume ? 'Resume' : 'Cover Letter';
    const route = isResume ? '/resume-builder' : '/cover-letters';
    const actionLabel = isResume ? 'Create Resume' : 'Generate Cover Letter';

    return (
        <div className="bg-white rounded-2xl border border-dashed border-gray-300 shadow-sm overflow-hidden flex flex-col">
            {/* Preview area */}
            <div className="relative bg-gray-50 flex-1 min-h-[200px] flex flex-col items-center justify-center gap-3 border-b border-gray-100 px-6 py-8">
                <div className="w-16 h-20 bg-white border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center">
                    <FilePlus size={24} className="text-gray-300" />
                </div>
                <p className="text-[12px] text-gray-400 font-medium text-center">
                    No {label} yet
                </p>
            </div>

            {/* Info */}
            <div className="p-4 flex items-center justify-between">
                <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-sm text-gray-400 uppercase tracking-wide truncate">
                        {label}
                    </h4>
                    <p className="text-[11px] text-gray-300 mt-0.5">
                        Not created yet
                    </p>
                </div>
                <button
                    onClick={() => navigate(route)}
                    className="shrink-0 ml-3 bg-[#059669] text-white text-[11px] font-semibold px-3 py-1.5 rounded-lg hover:bg-[#047857] transition-colors"
                >
                    {actionLabel}
                </button>
            </div>
        </div>
    );
}

/* ── Main career doc card ───────────────────────────────────── */
export default function CareerDocCard(props: DashboardCareerDoc) {
    const { id, name, type, updatedAt, isDefault, atsScore, isUploaded } = props as any;
    const navigate = useNavigate();
    const isResume = type === 'resume';
    const typeLabel = isResume ? 'Resume' : 'Cover Letter';
    const formattedDate = formatDate(updatedAt);
    
    // Uploaded ATS docs route to ATS report, builder resumes to builder editor
    // Cover letters route to cover letter editor
    let route = `/cover-letters/${id}`;
    if (isResume) {
        route = isUploaded ? `/ats-check/report/${id}` : `/resume-builder/editor/${id}`;
    }

    return (
        <div
            data-testid="career-doc-card"
            role="button"
            tabIndex={0}
            onClick={() => navigate(route)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(route);
                }
            }}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all cursor-pointer group overflow-hidden flex flex-col"
        >
            {/* Document preview */}
            <div className="relative bg-[#F8F9FA] flex-1 min-h-[200px] flex items-center justify-center border-b border-gray-100 px-8 py-6">
                {/* Paper mock — fills more of the card */}
                <div className="w-full max-w-[160px] bg-white border border-gray-200 rounded-lg shadow-md p-4 flex flex-col gap-2">
                    {/* Header */}
                    <div className="flex flex-col gap-1 border-b border-gray-100 pb-2 mb-1">
                        <div className="h-2.5 bg-gray-800 rounded-sm w-3/4" />
                        <div className="h-1.5 bg-gray-300 rounded-sm w-1/2" />
                        <div className="h-1.5 bg-gray-200 rounded-sm w-2/3" />
                    </div>
                    {/* Body lines */}
                    {[100, 90, 80, 95, 70, 85, 75, 60, 88, 65].map((w, i) => (
                        <div
                            key={i}
                            className="h-1.5 bg-gray-200 rounded-sm"
                            style={{ width: `${w}%` }}
                        />
                    ))}
                    {/* Section break */}
                    <div className="border-t border-gray-100 my-1" />
                    {[80, 65, 90, 70].map((w, i) => (
                        <div
                            key={`b-${i}`}
                            className="h-1.5 bg-gray-200 rounded-sm"
                            style={{ width: `${w}%` }}
                        />
                    ))}
                    {/* Icon at top left of paper */}
                    <div className="absolute top-3 left-3 opacity-20">
                        <FileText size={14} className="text-gray-600" />
                    </div>
                </div>

                {/* Default badge */}
                {isDefault && (
                    <span className="absolute top-3 right-3 bg-[#059669] text-white text-[10px] font-bold px-2.5 py-1 rounded-md">
                        Default
                    </span>
                )}
            </div>

            {/* Info */}
            <div className="p-4">
                <div className="flex items-start justify-between mb-1">
                    <h4 className="font-bold text-sm text-gray-900 truncate flex-1 uppercase tracking-wide group-hover:text-[#059669] transition-colors">
                        {name}
                    </h4>
                    <button
                        onClick={(e) => e.stopPropagation()}
                        className="text-gray-400 hover:text-gray-600 shrink-0 ml-2"
                    >
                        <MoreVertical size={15} />
                    </button>
                </div>
                {formattedDate && (
                    <p className="text-[11px] text-gray-400 mb-2">{formattedDate}</p>
                )}
                {atsScore != null ? (
                    <span className="bg-[#ECFDF5] text-[#059669] text-[10px] font-bold px-2.5 py-1 rounded-full border border-[#D1FAE5]">
                        Resume Score: {atsScore}%
                    </span>
                ) : (
                    <span className="bg-[#ECFDF5] text-[#059669] text-[10px] font-bold px-2.5 py-1 rounded-full border border-[#D1FAE5]">
                        {typeLabel}
                    </span>
                )}
            </div>
        </div>
    );
}
