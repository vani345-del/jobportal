import rightFallingPanda from '../../assets/homepage/rightfallingpanda.png';
import firstSwap from '../../assets/homepage/first_swap.png';
import uploadIcon from '../../assets/homepage/Upload.png';
import nlpEnhancement from '../../assets/homepage/nlp_enhancement.png';
import jobSearch from '../../assets/homepage/job_search.png';

export default function ResumeUploadProcess() {
    return (
        <section className="w-full bg-[#10B981] pt-32 pb-20 px-4 md:px-8 relative overflow-hidden">
            {/* Panda Decoration (Top Left) */}
            <div className="absolute top-0 left-0 w-[200px] md:w-[300px] lg:w-[400px] z-10 pointer-events-none">
                <img src={rightFallingPanda} alt="Playful Panda" className="w-full h-auto" />
            </div>

            <div className="mx-auto max-w-[1240px] relative z-20">
                {/* Header Section */}
                <div className="text-center mb-16 flex flex-col items-center">
                    <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-[#1e293b] px-5 py-2 text-xs font-semibold text-white shadow-lg">
                        <span>Whats Panda active</span>
                        <div className="flex items-center gap-1 opacity-70">
                            <span className="w-1 h-1 bg-white rounded-full animate-pulse"></span>
                            <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse delay-75"></span>
                            <span className="w-2 h-2 bg-white rounded-full animate-pulse delay-150"></span>
                        </div>
                    </div>

                    <h2 className="text-3xl md:text-5xl font-bold text-white leading-tight mb-4 tracking-tight">
                        Check your resume's ATS score<br />
                        with Panda's <span className="text-[#0F1729]">smart scan</span> 🐼
                    </h2>

                    <p className="text-white/80 text-base md:text-lg max-w-2xl text-center font-medium">
                        Personalized AI coaching to scale your career canopy. Stop wandering the woods. Step into a smarter ecosystem
                    </p>
                </div>

                {/* Main Content (2 Cols) */}
                <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20">

                    {/* Left Column: Image with Overlay */}
                    <div className="lg:w-1/2 relative">
                        {/* Main Image */}
                        <div className="rounded-[32px] overflow-hidden shadow-2xl relative">
                            <img src={firstSwap} alt="Resume Review" className="w-full h-auto object-cover min-h-[500px]" />

                        </div>

                        {/* Upload Card Overlay - Moved Outside */}
                        <div className="absolute bottom-8 right-4 md:-right-6 w-[240px] bg-white rounded-2xl p-4 shadow-2xl z-30">
                            <h4 className="font-bold text-[#0F1729] mb-3 text-sm">Upload Resume</h4>
                            <div className="border-2 border-dashed border-gray-200 rounded-xl p-4 flex flex-col items-center justify-center text-center bg-gray-50 mb-3">
                                <svg className="w-6 h-6 text-gray-400 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                </svg>
                                <p className="text-[10px] text-gray-500 leading-relaxed max-w-[140px]">
                                    Browse and chose the files you want to upload
                                </p>
                            </div>
                            <div className="flex justify-center">
                                <button className="w-8 h-8 bg-[#10B981] rounded-lg flex items-center justify-center text-white hover:bg-[#059669] transition-colors">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Stepper */}
                    <div className="lg:w-1/2 flex flex-col gap-8 relative pl-6 lg:pl-0">
                        {/* Connecting Line */}
                        <div className="absolute left-[45px] lg:left-[27px] top-12 bottom-12 w-1 bg-white/30 rounded-full hidden md:block"></div>

                        {/* Step 1 (Active) */}
                        <div className="relative flex items-start gap-6 bg-white rounded-2xl p-6 shadow-lg z-10 w-full max-w-[500px]">
                            {/* Line Cover (for clean connector) */}
                            <div className="absolute -left-[6px] top-1/2 -translate-y-1/2 w-4 h-16 bg-[#10B981] hidden md:block"></div>
                            {/* Connector Dot (Hidden for Card) */}

                            <div className="w-14 h-14 rounded-xl bg-[#334155] flex items-center justify-center flex-shrink-0 shadow-md">
                                <img src={uploadIcon} alt="Upload" className="w-8 h-8 object-contain" />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-[#0F1729] mb-2">01. Upload Resume for Review</h3>
                                <p className="text-sm text-[#64748B] leading-relaxed">
                                    Start by uploading your existing resume or create a new one from scratch.
                                </p>
                            </div>
                        </div>

                        {/* Step 2 */}
                        <div className="relative flex items-center gap-6 z-10 w-full max-w-[500px]">
                            <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0 backdrop-blur-sm border border-white/20">
                                <img src={nlpEnhancement} alt="Polish" className="w-7 h-7 object-contain brightness-0 invert" />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white mb-2">02 . The Polish Paw Resume</h3>
                                <p className="text-sm text-white/80 leading-relaxed font-medium">
                                    FAANG—company—approved resume, structured to meet top-tier hiring standards
                                </p>
                            </div>
                        </div>

                        {/* Step 3 */}
                        <div className="relative flex items-center gap-6 z-10 w-full max-w-[500px]">
                            <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0 backdrop-blur-sm border border-white/20">
                                <img src={jobSearch} alt="Hired" className="w-8 h-8 object-contain brightness-0 invert" />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white mb-2">03. Get Hired by Top Companies</h3>
                                <p className="text-sm text-white/80 leading-relaxed font-medium">
                                    Competitive compensation packages reaching $150,000 for top-tier candidates.
                                </p>
                            </div>
                        </div>

                    </div>
                </div>
            </div>
        </section>
    );
}
