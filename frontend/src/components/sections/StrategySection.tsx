import backgroundImage from '../../assets/homepage/backgroundimage.png';
import suitpanda from '../../assets/homepage/suitpanda.png';

export default function StrategySection() {
    return (
        <section className="w-full relative min-h-[500px] md:min-h-[600px] flex items-center justify-center overflow-hidden">
            {/* Background Image */}
            <div className="absolute inset-0 z-0">
                <img
                    src={backgroundImage}
                    alt="Bamboo Forest"
                    className="w-full h-full object-cover"
                />
            </div>

            <div className="relative z-10 flex flex-col items-center text-center px-4 md:px-8 w-full h-full justify-between pt-16 md:pt-20 pb-0">

                {/* Content Container */}
                <div className="flex flex-col items-center">
                    {/* Heading */}
                    <h2 className="text-3xl md:text-5xl lg:text-[56px] font-black text-white leading-[1.2] mb-8 font-sans tracking-tight drop-shadow-md max-w-4xl">
                        Land Your <span className="text-[#A5F3FC] opacity-90">Dream Job</span> with Career<br className="hidden md:block" />
                        Panda's Single Strategy
                    </h2>

                    {/* Button */}
                    <button className="flex w-auto px-8 h-[50px] items-center justify-center gap-[10px] border border-black bg-white text-base md:text-lg font-bold leading-[28px] text-[#0F1729] shadow-[5px_5px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000] z-20">
                        <span>Lets Started !</span>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                    </button>
                </div>

                {/* Panda in Suit - Positioned at Bottom */}
                <div className="relative w-[280px] md:w-[360px] lg:w-[420px] mt-12 md:mt-auto translate-y-4">
                    <img
                        src={suitpanda}
                        alt="Panda in Suit"
                        className="w-full h-full object-contain drop-shadow-2xl"
                    />
                </div>

            </div>
        </section>
    );
}
