import { useNavigate } from 'react-router-dom';
export function InterviewQuestionsSidebarWidget() {
    const navigate = useNavigate();
    return (
        <div className="bg-white rounded-[20px] p-6 border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-xl transition-all duration-500">
            {/* SECTION 1: HEADING AREA */}
            <div className="flex gap-4 mb-6">
                <div className="w-14 h-14 shrink-0">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771602056/Adobe_Express_-_file_29_1_g9rojl.png"
                        alt="Bubble Icon"
                        className="w-full h-full object-contain"
                    />
                </div>
                <div className="pt-1">
                    <h3 className="font-['Plus_Jakarta_Sans'] font-semibold text-gray-900 text-[18px] md:text-[24px] leading-[31px] tracking-tight mb-2">
                        Crack Interview Questions Coolly
                    </h3>
                    <p className="text-[13px] text-gray-600 font-medium leading-relaxed">
                        Smart keywords, clean layout, zero bot confusion — straight past ATS, right to the recruiter. 🚀
                    </p>
                </div>
            </div>

            {/* SECTION 2: IMAGE CONTAINER */}
            <div className="mb-8 relative overflow-hidden rounded-2xl group/img">
                <img
                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771602055/Frame_2412_3_dxtrk1.png"
                    alt="Interview Content Preview"
                    className="w-full h-auto object-contain transform group-hover/img:scale-105 transition-transform duration-700"
                />
            </div>

            {/* SECTION 3: INFORMATION AREA */}
            <div className="space-y-6 mb-8">
                <p className="text-[15px] text-gray-800 font-bold leading-snug">
                    Designed to impress humans and outsmart hiring bots. This resume is packed with the right keywords, clean formatting, and zero confusing layouts
                </p>

                <ul className="space-y-4">
                    {[
                        "Brain-Teasing Questions",
                        "Module based content",
                        "finally, an MCQ Question also"
                    ].map((item, idx) => (
                        <li key={idx} className="flex items-center gap-3 text-[15px] font-bold text-gray-800">
                            <div className="w-5 h-5 shrink-0">
                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771600032/circle_1_ozdbj9.png"
                                    alt="Check Icon"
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
                className="w-full h-14 rounded-xl text-white text-[16px] font-black shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                style={{ background: '#7E0EE0' }}
                onClick={() => navigate('/resources/interviews')}
            >
                View Interview Question
            </button>
        </div>
    );
}
