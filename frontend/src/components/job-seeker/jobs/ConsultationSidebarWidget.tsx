import { MessageSquare } from "lucide-react";
import { useNavigate } from 'react-router-dom';

export function ConsultationSidebarWidget() {
    const navigate = useNavigate();
    return (
        <div
            className="rounded-[20px] p-6 border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-xl transition-all duration-700 min-h-[450px] flex flex-col"
            style={{ background: 'linear-gradient(0deg, #FFFFFF 0%, #D0E5FF 100%)' }}
        >
            {/* SECTION 1: TEXT CONTENT */}
            <div className="relative z-10 mb-6">
                <h3 className="font-['Plus_Jakarta_Sans'] font-semibold text-gray-900 text-[18px] md:text-[24px] leading-[31px] tracking-tight mb-4">
                    Feeling Lost in Your Career? <span className="text-[#1877F2]">Don't Worry</span> Career Panda's With <span className="text-[#059669]">You</span> 🐼
                </h3>
                <p className="text-[13px] text-gray-600 font-medium leading-relaxed">
                    Get real-time feedback, improve your answers, and boost your chances with top employers
                </p>
            </div>

            {/* SECTION 2: BUTTON */}
            <div className="relative z-10 mb-10">
                <button
                    className="h-12 px-6 rounded-lg bg-[#1877F2] text-white text-[14px] font-black shadow-lg hover:bg-blue-600 transition-all flex items-center gap-2 group/btn"
                    onClick={() => navigate('/consultation')}
                >
                    <MessageSquare size={16} className="group-hover/btn:scale-110 transition-transform" />
                    Consult Now!
                </button>
            </div>

            {/* SECTION 3: IMAGE AREA (Panda) */}
            <div className="mt-auto relative z-10 flex justify-center pb-4">
                <img
                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770354426/e83a4a9e-68ee-468e-b026-730250ac8b70_1_d98wsy.png"
                    alt="Panda Illustration"
                    className="w-[220px] h-auto object-contain transform group-hover:scale-105 transition-transform duration-1000"
                />
            </div>

            {/* SECTION 4: BOTTOM DECORATIVE IMAGE (Grass) */}
            <div className="absolute bottom-0 left-0 w-full z-20 pointer-events-none">
                <img
                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771601824/grass_ofjgte.png"
                    alt="Decorative Grass"
                    className="w-full h-auto object-cover translate-y-[5%]"
                />
            </div>
        </div>
    );
}
