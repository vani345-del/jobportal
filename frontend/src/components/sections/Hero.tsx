import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import herobg from '../../assets/homepage/herobg.png';
import readingPanda from '../../assets/homepage/readingpanda.png';
import sleepingPanda from '../../assets/homepage/sleepingpanda.png';
import interviewPandas from '../../assets/homepage/interviewpandas.png';
import rockPanda from '../../assets/homepage/pandaontherock.png';
import atsscore from '../../assets/homepage/atsscore.png';
import consultation from '../../assets/homepage/fullconsultation.png';
import applyJobs from '../../assets/homepage/applyjobs.png';

export default function Hero() {
    const [visiblePandas, setVisiblePandas] = useState<number>(0);

    useEffect(() => {
        // Trigger animations one by one
        const timeouts = [
            setTimeout(() => setVisiblePandas(1), 500),  // Reading Panda
            setTimeout(() => setVisiblePandas(2), 1200), // Sleeping Panda
            setTimeout(() => setVisiblePandas(3), 1900), // Interview Pandas
            setTimeout(() => setVisiblePandas(4), 2600), // Rock Panda
        ];
        return () => timeouts.forEach(clearTimeout);
    }, []);

    return (
        <section className="relative w-full h-[calc(100dvh-85px)] md:h-[calc(100vh-85px)] overflow-hidden bg-[#fcfbf7]">

            {/* Background Image Layer */}
            <div
                className="absolute inset-x-0 bottom-0 z-0 w-full h-full bg-cover bg-bottom bg-no-repeat"
                style={{
                    backgroundImage: `url(${herobg})`,
                    backgroundSize: 'cover' // Ensuring cover
                }}
            />

            {/* Content Layer (Text) */}
            <div className="relative z-30 flex h-full flex-col items-center justify-start pt-4 md:pt-6 px-4 text-center">

                {/* 1. Trusted Badge */}
                <div className="mb-2 inline-flex items-center gap-3 rounded-full border border-gray-200 bg-white/60 px-3 py-1 backdrop-blur-sm shadow-sm transition-transform hover:scale-105 cursor-default scale-90 md:scale-100">
                    <div className="flex -space-x-2">
                        <img className="h-5 w-5 rounded-full border-2 border-white object-cover" src="https://i.pravatar.cc/100?img=12" alt="User" />
                        <img className="h-5 w-5 rounded-full border-2 border-white object-cover" src="https://i.pravatar.cc/100?img=33" alt="User" />
                        <img className="h-5 w-5 rounded-full border-2 border-white object-cover" src="https://i.pravatar.cc/100?img=5" alt="User" />
                    </div>
                    <span className="text-[9px] md:text-[11px] font-bold text-[#0F1729]">Trusted by 100+ Global professionals</span>
                </div>

                {/* 2. Main Headline */}
                <h1 className="max-w-[900px] text-3xl font-semibold tracking-[-0.01em] text-[#0F1729] sm:text-2xl md:text-3xl lg:text-[50px] lg:leading-[60px] drop-shadow-sm mb-2 md:mb-0">
                    Your Career with a Little <br className="hidden md:block" />
                    Panda <span className="text-[#059669]">Magic</span> and AI.
                </h1>

                {/* 3. Subheadline */}
                <p className="mt-2 md:mt-4 max-w-2xl text-xs md:text-base text-[#65758B] leading-relaxed font-small px-2">
                    The ultimate bamboo forest for global talent: Everything you need to climb the career canopy, crush your visa hurdles, and polish your resume—with a panda by your side.
                </p>

                {/* 4. CTA Buttons */}
                <div className="mt-4 flex flex-row items-center gap-3 w-full justify-center">
                    <Link to="/register" className="h-[38px] min-w-[130px] flex items-center justify-center border-2 border-black bg-white text-[12px] md:text-[14px] font-bold text-[#0F1729] shadow-[3px_3px_0px_0px_#000000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[1px_1px_0px_0px_#000000]">
                        Start Free trial
                    </Link>
                    <button className="h-[38px] min-w-[130px] flex items-center justify-center rounded-full bg-white border border-gray-200 hover:bg-gray-50 text-[12px] md:text-[14px] font-bold text-[#0F1729] shadow-sm transition-all">
                        Watch Demo
                    </button>
                </div>
            </div>

            {/* Pandas Animation Layer - Optimized for Space */}
            <div className="absolute inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[1920px] h-full pointer-events-none">

                {/* 1. Reading Panda (Left) */}
                <div
                    className={`absolute bottom-[10%] left-[-2%] md:left-[5%] w-[25%] md:w-[13%] min-w-[90px] md:min-w-[150px] transition-all duration-700 ease-out transform ${visiblePandas >= 1 ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-12 scale-95'}`}
                >
                    <img src={readingPanda} alt="Reading Panda" className="w-full h-auto drop-shadow-xl" />
                    <img
                        src={atsscore}
                        alt="ATS Score 92%"
                        className={`absolute -top-6 md:-top-10 left-[20%] md:left-[60%] w-[80px] md:w-[140px] transition-all delay-500 duration-500 ${visiblePandas >= 1 ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`}
                    />
                </div>

                {/* 2. Sleeping Panda (Center-Left) - Hidden on Mobile */}
                <div
                    className={`hidden lg:block absolute bottom-[8%] left-[30%] md:left-[35%] w-[20%] md:w-[14%] min-w-[110px] md:min-w-[150px] transition-all duration-700 ease-out transform ${visiblePandas >= 2 ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-12 scale-95'}`}
                >
                    <img src={sleepingPanda} alt="Sleeping Panda" className="w-full h-auto drop-shadow-lg" />
                </div>

                {/* 3. Interview Pandas (Center-Right) */}
                <div
                    className={`absolute bottom-[12%] right-[32%] md:right-[25%] w-[25%] md:w-[15%] min-w-[100px] md:min-w-[170px] transition-all duration-700 ease-out transform ${visiblePandas >= 3 ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-12 scale-95'}`}
                >
                    <img src={interviewPandas} alt="Interview Pandas" className="w-full h-auto drop-shadow-xl" />
                    <img
                        src={consultation}
                        alt="1:1 Consultation"
                        className={`absolute -top-8 md:-top-16 left-1/2 -translate-x-1/2 w-[90px] md:w-[150px] z-50 transition-all delay-500 duration-500 ${visiblePandas >= 3 ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`}
                    />
                </div>

                {/* 4. Rock Panda (Right) */}
                <div
                    className={`absolute bottom-[14%] right-[-5%] md:right-[-2%] w-[28%] md:w-[17%] min-w-[110px] md:min-w-[190px] transition-all duration-700 ease-out transform ${visiblePandas >= 4 ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-12 scale-95'}`}
                >
                    <img src={rockPanda} alt="Panda on Rock" className="w-full h-auto drop-shadow-2xl" />
                    <img
                        src={applyJobs}
                        alt="Apply Jobs"
                        className={`absolute top-[-15%] md:top-[0%] -left-[10px] md:-left-[30px] w-[80px] md:w-[120px] transition-all delay-500 duration-500 ${visiblePandas >= 4 ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`}
                    />
                </div>

            </div>
        </section>
    );
}
