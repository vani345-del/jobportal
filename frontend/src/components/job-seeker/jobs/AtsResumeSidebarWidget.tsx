import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useToast } from '../../../context/ToastContext';
import type { RootState } from '../../../store';

export function AtsResumeSidebarWidget() {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    return (
        <div className="bg-[#F6FAFF] rounded-[20px] p-6 border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-xl transition-all duration-500">
            {/* SECTION 1: Heading & Info */}
            <div className="flex gap-4 mb-6">
                <div className="w-14 h-14 shrink-0">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/Gemini_Generated_Image_e0207me0207me020_1_jikjys.png"
                        alt="Bot Icon"
                        className="w-full h-full object-contain"
                    />
                </div>
                <div className="pt-1">
                    <h3 className="font-jakarta font-semibold text-gray-900 text-[18px] md:text-[24px] leading-[31px] tracking-tight mb-2">
                        Beat the Bots: ATS-Optimized Resume
                    </h3>
                    <p className="text-[13px] text-gray-600 font-medium leading-relaxed">
                        Smart keywords, clean layout, zero bot confusion — straight past ATS, right to the recruiter. 🚀
                    </p>
                </div>
            </div>

            {/* SECTION 2: Image Container with Overlap */}
            {/* SECTION 2: Stacked Resume Images */}
            <div className="bg-[#DCE8F8] rounded-2xl p-6 mb-8 relative overflow-hidden flex items-center justify-center min-h-[220px]">
                <div className="relative w-full max-w-[160px] flex items-center justify-center">
                    {/* First Image (Peeking out from the left) */}
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771599848/Frame_2131_4x_jjvoov.png"
                        alt="Resume Preview Back"
                        className="w-full h-auto object-contain absolute transform -translate-x-6 translate-y-1.5"
                    />
                    {/* Second Image (Main front card) */}
                    <div className="relative z-10 w-full h-auto drop-shadow-2xl transform group-hover:scale-[1.02] transition-transform duration-700">
                        <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771599848/Frame_2131_4x_jjvoov.png"
                            alt="Resume Preview Front"
                            className="w-full h-auto object-contain"
                        />
                        {/* Status/Score Overlay Icon - Positioned Top Right of the front card */}
                        <div className="absolute -top-1 -right-2 w-14 h-14 z-20 transform hover:scale-110 transition-transform duration-500">
                            <img
                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771649209/Frame_2416_wfgaaq.png"
                                alt="Status Badge"
                                className="w-full h-full object-contain"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* SECTION 3: Information & Bullets */}
            <div className="space-y-6 mb-8">
                <p className="text-[15px] text-gray-800 font-bold leading-snug">
                    Designed to impress humans and outsmart hiring bots. This resume is packed with the right keywords, clean formatting, and zero confusing layouts
                </p>

                <ul className="space-y-4">
                    {[
                        "ATS-Ready Layouts",
                        "Professional Templates",
                        "AI- Powered guidance"
                    ].map((item, idx) => (
                        <li key={idx} className="flex items-center gap-3 text-[15px] font-bold text-gray-800">
                            <div className="w-5 h-5 shrink-0">
                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771600032/circle_1_ozdbj9.png"
                                    alt="Bullet Icon"
                                    className="w-full h-full object-contain"
                                />
                            </div>
                            {item}
                        </li>
                    ))}
                </ul>
            </div>

            {/* FINAL BUTTON */}
            <button
                className="w-full h-14 rounded-xl text-white text-[16px] font-black shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98] uppercase tracking-wide flex items-center justify-center gap-2"
                style={{ background: 'linear-gradient(180deg, #0073FF 0%, #0DA2FF 100%)' }}
                onClick={(e) => {
                    if (agentManaged?.isManagedByAgent) {
                        e.preventDefault();
                        showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                        return;
                    }
                    navigate('/resume-builder');
                }}
            >
                Build resume now!
            </button>
        </div>
    );
}
