import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useToast } from '../../../context/ToastContext';
import type { RootState } from '../../../store';

export function CoverLetterSidebarWidget() {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    return (
        <div className="bg-[#F6FAFF] rounded-[20px] p-6 border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-xl transition-all duration-500">
            {/* SECTION 1: HEADING AREA */}
            <div className="flex gap-4 mb-6">
                <div className="w-14 h-14 shrink-0">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770281737/coverlettergeneration_gjotij.png"
                        alt="Sheet Icon"
                        className="w-full h-full object-contain"
                    />
                </div>
                <div className="pt-1">
                    <h3 className="font-jakarta font-semibold text-gray-900 text-[18px] md:text-[24px] leading-[31px] tracking-tight mb-2">
                        Tailored in Seconds, Hired in Style
                    </h3>
                    <p className="text-[13px] text-gray-600 font-medium leading-relaxed">
                        Smart keywords, clean layout, zero bot confusion — straight past ATS, right to the recruiter. 🚀
                    </p>
                </div>
            </div>

            {/* SECTION 2: IMAGE CONTAINER */}
            <div className="bg-[#DCE8F8]/60 rounded-2xl mb-8 relative overflow-hidden flex items-center justify-center p-0">
                <img
                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771600309/Frame_2412_zvuuev.png"
                    alt="Cover Letter Previews"
                    className="w-full h-auto object-cover group-hover:scale-[1.03] transition-transform duration-700"
                />
            </div>

            {/* SECTION 3: INFORMATION AREA */}
            <div className="mb-8">
                <p className="text-[15px] text-gray-800 font-bold leading-snug">
                    Designed to stand out to both humans and hiring bots with the right keywords and a clean, clear layout
                </p>
            </div>

            {/* FINAL BUTTON */}
            <button
                className="w-full h-14 rounded-xl text-white text-[16px] font-black shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                style={{
                    background: 'linear-gradient(360deg, #059669 0%, #059669 51.8%)'
                }}
                onClick={(e) => {
                    if (agentManaged?.isManagedByAgent) {
                        e.preventDefault();
                        showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                        return;
                    }
                    navigate('/cover-letters');
                }}
            >
                Write cover letter
            </button>
        </div>
    );
}
