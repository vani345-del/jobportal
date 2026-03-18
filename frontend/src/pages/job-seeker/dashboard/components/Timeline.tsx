import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectSummary, fetchSummary } from '../../../../store/slices/myJobsSlice';
import { useAuth } from '@clerk/clerk-react';

const STEPS = [
    { label: 'Confused but "Motivated"' },
    { label: 'No More Copy-Paste Resumes' },
    { label: 'Knows Where Jobs Actually Exist!' },
    { label: 'Turns Nervous into Confident*' },
    { label: 'Career Mode: Legendary' },
];

const TOTAL = STEPS.length; // 5

export default function Timeline() {
    const dispatch = useDispatch<any>();
    const { getToken } = useAuth();
    const summary = useSelector(selectSummary);

    useEffect(() => {
        (async () => {
            const token = await getToken();
            if (token) dispatch(fetchSummary(token));
        })();
    }, [dispatch, getToken]);

    /**
     * Compute the furthest stage reached, regardless of order.
     * Each condition maps to a stage index (0-based). We take the max
     * so skipping earlier stages doesn't cap the bar at a lower stage.
     *
     * Stage 0 — just registered (always true once logged in)
     * Stage 1 — has a resume
     * Stage 2 — has viewed a job
     * Stage 3 — has applied to a job
     * Stage 4 — has been interviewed
     */
    const stageReached = Math.max(
        0,
        summary.hasResume ? 1 : -1,
        summary.hasViewedJob ? 2 : -1,
        summary.hasApplied ? 3 : -1,
        summary.hasInterviewed ? 4 : -1,
    );

    // Progress line: spans from center of node 0 to center of node `stageReached`.
    // With justify-between, node centers are at positions: i / (TOTAL - 1) * 100%
    // The line starts at the center of node 0 (left: 0 since it's flush left with justify-between)
    // and ends at the center of node `stageReached`.
    const progressWidth = stageReached === 0
        ? '0%'
        : `${(stageReached / (TOTAL - 1)) * 100}%`;

    return (
        <div className="bg-white rounded-2xl p-5 md:p-6 shadow-sm border border-gray-100">
            <h3 className="font-bold text-base md:text-lg text-gray-900 mb-8">
                Your Job Search Process
            </h3>
            <div className="relative flex items-start justify-between">
                {/* Background connector line — sits at vertical center of nodes (top-4 = 16px = half of w-8) */}
                <div className="absolute left-0 right-0 top-4 h-0.5 bg-gray-200 z-0" />

                {/* Green progress line */}
                {stageReached > 0 && (
                    <div
                        className="absolute top-4 h-0.5 bg-[#059669] z-0 transition-all duration-500"
                        style={{ left: 0, width: progressWidth }}
                    />
                )}

                {STEPS.map((step, idx) => {
                    const isCompleted = idx < stageReached;
                    const isActive = idx === stageReached;
                    const isFuture = idx > stageReached;

                    return (
                        <div key={idx} className="relative z-10 flex flex-col items-center text-center w-[18%]">
                            {/* Node */}
                            <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 transition-all duration-300 ${isActive
                                        ? 'bg-[#059669] border-2 border-[#059669] shadow-md'
                                        : isCompleted
                                            ? 'bg-[#059669] border-2 border-[#059669]'
                                            : 'bg-white border-2 border-gray-300'
                                    }`}
                            >
                                {isActive ? (
                                    <span className="text-base leading-none" role="img" aria-label="panda">🐼</span>
                                ) : isCompleted ? (
                                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                    </svg>
                                ) : (
                                    <div className="w-2 h-2 rounded-full bg-gray-300" />
                                )}
                            </div>

                            {/* Label */}
                            <span
                                className={`text-[9px] md:text-[11px] font-medium leading-tight ${isFuture ? 'text-gray-400' : 'text-[#059669]'
                                    }`}
                            >
                                {step.label}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
