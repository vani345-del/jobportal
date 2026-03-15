import { useSelector } from 'react-redux';
import { selectMyJobs } from '../../../../store/slices/myJobsSlice';

const STEPS = [
    { label: 'Confused but "Motivated"', key: 'start' },
    { label: 'No More Copy-Paste Resumes', key: 'resume' },
    { label: 'Knows Where Jobs Actually Exist!', key: 'jobs' },
    { label: 'Turns Nervous into Confident*', key: 'applied' },
    { label: 'Career Mode: Legendary', key: 'offered' },
] as const;

export default function Timeline() {
    const myJobs = useSelector(selectMyJobs);

    // Determine progress dynamically
    const hasApplied = myJobs.some((j) => j.applied);
    const hasOffer = myJobs.some((j) => j.offered);

    const activeIndex = hasOffer ? 4 : hasApplied ? 3 : myJobs.length > 0 ? 2 : 1;

    return (
        <div className="bg-white rounded-2xl p-5 md:p-6 shadow-sm border border-gray-100">
            <h3 className="font-bold text-base md:text-lg text-gray-900 mb-6">
                Your Job Search Process
            </h3>
            <div className="relative flex items-start justify-between">
                <div className="absolute left-0 right-0 top-3 h-0.5 bg-gray-200" />
                {STEPS.map((step, idx) => {
                    const isCompleted = idx < activeIndex;
                    const isActive = idx === activeIndex;
                    return (
                        <div key={idx} className="relative z-10 flex flex-col items-center text-center w-[18%]">
                            <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center bg-white mb-2 ${isCompleted ? 'border-[#059669]' : isActive ? 'border-[#059669] bg-[#059669]' : 'border-gray-300'
                                }`}>
                                {isCompleted && <div className="w-2.5 h-2.5 bg-[#059669] rounded-full" />}
                                {isActive && <div className="w-2.5 h-2.5 bg-white rounded-full" />}
                            </div>
                            <span className={`text-[9px] md:text-[11px] font-medium leading-tight ${isCompleted || isActive ? 'text-[#059669]' : 'text-gray-400'
                                }`}>
                                {step.label}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
