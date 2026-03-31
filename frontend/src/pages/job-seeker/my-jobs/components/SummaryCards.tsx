import React from 'react';
import type { JobSummary } from '../../../../store/slices/myJobsSlice';

interface SummaryCardsProps {
    summary: JobSummary;
}

const cards = [
    {
        key: 'savedCount',
        label: 'Saved',
        gradient: 'linear-gradient(180deg, #FFFFFF 0%, #FFF9E6 100%)',
        countColor: '#D97706',
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772001906/Adobe_Express_-_file_34_1_1_emnsef.png',
    },
    {
        key: 'applicationsSubmitted',
        label: 'Applied',
        gradient: 'linear-gradient(180deg, #FFFFFF 0%, #E6FFF7 100%)',
        countColor: '#059669',
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772001906/Adobe_Express_-_file_34_1_1_emnsef.png',
    },
    {
        key: 'interviewStage',
        label: 'Interview',
        gradient: 'linear-gradient(180deg, #FFFFFF 0%, #DAEAFF 100%)',
        countColor: '#2563EB',
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772001805/Adobe_Express_-_file_35_1_bdylke.png',
    },
    {
        key: 'offeredCount',
        label: 'Offered',
        gradient: 'linear-gradient(180deg, #FFFFFF 0%, #F3E8FF 100%)',
        countColor: '#7C3AED',
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772001906/Adobe_Express_-_file_34_1_1_emnsef.png',
    },
];

export const SummaryCards: React.FC<SummaryCardsProps> = ({ summary }) => {
    const values: Record<string, number> = {
        savedCount: summary.savedCount ?? 0,
        applicationsSubmitted: summary.applicationsSubmitted,
        interviewStage: summary.interviewStage,
        offeredCount: summary.offeredCount ?? 0,
    };

    return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
            {cards.map((card) => (
                <div
                    key={card.key}
                    className="rounded-2xl overflow-hidden border border-gray-100"
                    style={{ background: card.gradient }}
                >
                    <div className="flex items-center justify-between p-3 sm:p-4 min-h-22.5 sm:min-h-27.5">
                        <div className="flex flex-col gap-1">
                            <span
                                className="text-gray-700"
                                style={{
                                    fontFamily: '"Plus Jakarta Sans", sans-serif',
                                    fontWeight: 600,
                                    fontSize: 'clamp(12px, 1.3vw, 15px)',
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
                                    fontSize: 'clamp(22px, 2.5vw, 30px)',
                                    lineHeight: '1.2',
                                }}
                            >
                                {values[card.key] ?? 0}
                            </span>
                        </div>
                        <img
                            src={card.image}
                            alt={card.label}
                            className="w-12 h-12 sm:w-16 sm:h-16 object-contain shrink-0"
                        />
                    </div>
                </div>
            ))}
        </div>
    );
};
