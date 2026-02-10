import { MessageCircle } from "lucide-react";

export function ResumeBuilderWidget() {
    return (
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm relative overflow-hidden group">
            <div className="flex items-start justify-between relative z-10">
                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/REsumeScorechecker_nwmhos.png" className="w-8 h-8 object-contain" alt="Resume" />
                        <h3 className="font-bold text-gray-900 leading-tight">Beat the Bots: ATS-<br />Optimized Resume</h3>
                    </div>
                    <p className="text-xs text-gray-500 mb-4 leading-relaxed max-w-[200px]">
                        Your resume is competing against bots. We give you the right keywords.
                    </p>
                </div>
                {/* Score Semi-Circle Placeholder */}
                <div className="w-12 h-12 rounded-full border-4 border-[#059669] border-t-transparent border-l-transparent -rotate-45 flex items-center justify-center text-[10px] font-bold text-[#059669] bg-green-50 shadow-sm">
                    90%
                </div>
            </div>

            <div className="relative z-10 bg-green-50 rounded-xl p-3 border border-green-100 mb-4">
                <ul className="space-y-2">
                    <li className="flex items-center gap-2 text-[10px] font-medium text-gray-700">
                        <span className="text-[#059669]">✓</span> ATS-Ready Layouts
                    </li>
                    <li className="flex items-center gap-2 text-[10px] font-medium text-gray-700">
                        <span className="text-[#059669]">✓</span> Professional Templates
                    </li>
                    <li className="flex items-center gap-2 text-[10px] font-medium text-gray-700">
                        <span className="text-[#059669]">✓</span> AI-Powered guidance
                    </li>
                </ul>
            </div>

            <button className="relative z-10 w-full bg-[#3B82F6] hover:bg-[#2563EB] text-white py-2.5 rounded-lg text-xs font-bold shadow-md shadow-blue-200 transition-all">
                Build resume now!
            </button>
        </div>
    );
}

export function CoverLetterWidget() {
    return (
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm relative overflow-hidden">
            <div className="flex gap-3 mb-4">
                <div className="w-10 h-10 bg-orange-50 rounded-lg flex items-center justify-center text-2xl">📝</div>
                <div>
                    <h3 className="font-bold text-gray-900 leading-tight">Tailored in Seconds,<br />Hired in Style</h3>
                    <p className="text-[10px] text-gray-400 mt-1">Start from scratch or upload existing.</p>
                </div>
            </div>

            {/* Company Logos Strip */}
            <div className="flex gap-2 mb-4 opacity-70 grayscale">
                {[1, 2, 3, 4].map(i => (
                    <div key={i} className="w-6 h-6 rounded-full bg-gray-100"></div>
                ))}
            </div>

            <div className="relative h-24 bg-gradient-to-br from-green-50 to-white rounded-xl border border-green-100 mb-4 overflow-hidden flex items-center justify-center">
                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770281737/coverlettergeneration_gjotij.png" className="h-[90%] w-auto object-contain drop-shadow-md transform rotate-[-5deg] hover:rotate-0 transition-transform duration-500" alt="Cover Letter" />
            </div>

            <button className="w-full bg-[#059669] hover:bg-[#047857] text-white py-2.5 rounded-lg text-xs font-bold shadow-md shadow-green-200 transition-all">
                Write cover letter
            </button>
        </div>
    );
}

export function FreshArticlesWidget() {
    return (
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <h3 className="font-bold text-gray-900 mb-4">Fresh Articles for Your Career</h3>
            <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-3 group cursor-pointer">
                        <div className="w-16 h-12 bg-gray-100 rounded-lg overflow-hidden shrink-0">
                            <img src={`https://source.unsplash.com/random/100x100?office,${i}`} className="w-full h-full object-cover group-hover:scale-110 transition-transform" alt="Article" />
                        </div>
                        <div>
                            <h4 className="text-[11px] font-bold text-gray-800 leading-tight group-hover:text-[#059669] transition-colors">How to Make Your Resume POP, Not Just Fizzle</h4>
                            <p className="text-[10px] text-gray-400 mt-1">5 min read</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export function ConsultationWidget() {
    return (
        <div className="bg-gradient-to-b from-blue-50 to-white rounded-2xl p-6 border border-blue-100 text-center relative overflow-hidden">
            <h3 className="font-bold text-gray-900 text-lg mb-2 relative z-10">Feeling Lost in Your Career? <span className="text-blue-600">Don't Worry</span></h3>
            <p className="text-xs text-gray-600 mb-4 relative z-10">Get 1-on-1 feedback, improve your answer, and boost your interview confidence!</p>

            <button className="relative z-10 bg-[#3B82F6] text-white px-6 py-2 rounded-full text-xs font-bold flex items-center gap-2 mx-auto hover:bg-[#2563EB] transition-colors shadow-blue-200 shadow-lg">
                <MessageCircle size={14} /> Consult Now
            </button>

            <div className="mt-6 flex justify-center sticky bottom-0">
                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770287090/3panda_yi2zla.png" className="w-32 h-auto object-contain" alt="Panda" />
            </div>
        </div>
    );
}
