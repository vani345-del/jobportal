import { useUser } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';

export default function WelcomeBanner() {
    const { user } = useUser();
    const navigate = useNavigate();

    return (
        <div>
            <h1 className="text-xl md:text-3xl font-bold text-gray-900 mb-1">
                Welcome {user?.firstName || 'there'} <span>👋</span>
            </h1>
            <p className="text-sm text-gray-500 mb-6">
                Pick up where you left off. Build, tailor, and land your next role faster.
            </p>

            <div className="bg-[#ECFDF5] rounded-2xl p-5 md:p-8 flex items-center justify-between relative overflow-hidden border border-[#D1FAE5]">
                <div className="relative z-10 max-w-[65%]">
                    <h2 className="text-lg md:text-2xl font-bold text-gray-900 mb-2 leading-tight">
                        Are you actively seeking new opportunities at this time?
                    </h2>
                    <p className="text-xs md:text-sm text-gray-600 mb-4">
                        Tell us so we can tailor jobs and career guidance just for you.
                    </p>
                    <button
                        onClick={() => navigate('/job-match')}
                        className="bg-[#1F2937] text-white px-5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 hover:bg-black transition-colors shadow-md"
                    >
                        📅 Start Journey now!
                    </button>
                </div>
                <div className="hidden md:flex absolute inset-y-0 right-3 w-[32%] max-w-70 items-end justify-end pointer-events-none">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770287090/3panda_yi2zla.png"
                        alt="Pandas"
                        className="w-full h-full object-contain object-bottom-right"
                    />
                </div>
            </div>
        </div>
    );
}
