import React from 'react';
import type { JobSummary } from '../../../../store/slices/myJobsSlice';

interface SummaryCardsProps {
    summary: JobSummary;
}

const cards = [
    {
        key: 'totalTracked',
        label: 'Total Tracked',
        gradient: 'linear-gradient(180deg, #FFFFFF 0%, #DAEAFF 100%)',
        countColor: '#2563EB',
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772001906/Adobe_Express_-_file_34_1_1_emnsef.png',
    },
    {
        key: 'applicationsSubmitted',
        label: 'Application Submitted',
        gradient: 'linear-gradient(180deg, #FFFFFF 0%, #E6FFF7 100%)',
        countColor: '#059669',
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772001906/Adobe_Express_-_file_34_1_1_emnsef.png',
    },
    {
        key: 'interviewStage',
        label: 'Interview Stage',
        gradient: 'linear-gradient(180deg, #FFFFFF 0%, #FFE5E3 100%)',
        countColor: '#DC2626',
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772001805/Adobe_Express_-_file_35_1_bdylke.png',
    },
];

export const SummaryCards: React.FC<SummaryCardsProps> = ({ summary }) => {
    const values: Record<string, number> = {
        totalTracked: summary.totalTracked,
        applicationsSubmitted: summary.applicationsSubmitted,
        interviewStage: summary.interviewStage,
    };

    return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            {cards.map((card) => (
                <div
                    key={card.key}
                    className="rounded-2xl overflow-hidden border border-gray-100"
                    style={{ background: card.gradient }}
                >
                    <div className="flex items-center justify-between p-4 sm:p-5 min-h-[110px] sm:min-h-[120px]">
                        {/* Left: label + count */}
                        <div className="flex flex-col gap-1">
                            <span
                                className="text-gray-700"
                                style={{
                                    fontFamily: '"Plus Jakarta Sans", sans-serif',
                                    fontWeight: 600,
                                    fontSize: 'clamp(13px, 1.5vw, 16px)',
                                    lineHeight: '24px',
                                    letterSpacing: '0px',
                                }}
                            >
                                {card.label}
                            </span>
                            <span
                                className="font-bold"
                                style={{
                                    color: card.countColor,
                                    fontFamily: '"Plus Jakarta Sans", sans-serif',
                                    fontWeight: 700,
                                    fontSize: 'clamp(24px, 3vw, 32px)',
                                    lineHeight: '1.2',
                                }}
                            >
                                {values[card.key] ?? 0}
                            </span>
                        </div>

                        {/* Right: image */}
                        <img
                            src={card.image}
                            alt={card.label}
                            className="w-16 h-16 sm:w-20 sm:h-20 object-contain flex-shrink-0"
                        />
                    </div>
                </div>
            ))}
        </div>
    );
};
