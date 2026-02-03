import backgroundImage from '../../assets/homepage/backgroundimage.png';

const suitpanda = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770114255/suitpanda_uiyrwm.png";

export default function StrategySection() {
    return (
        <section className="w-full relative min-h-[400px] md:min-h-[480px] lg:min-h-[540px] xl:min-h-[600px] 2xl:min-h-[840px] flex items-center justify-center overflow-hidden">
            {/* Background Image */}
            <div className="absolute inset-0 z-0">
                <img
                    src={backgroundImage}
                    alt="Bamboo Forest"
                    className="w-full h-full object-cover"
                />
            </div>

            <div className="relative z-10 flex flex-col items-center text-center px-3 md:px-5 lg:px-7 xl:px-9 2xl:px-16 w-full h-full justify-between pt-10 md:pt-12 lg:pt-16 xl:pt-20 2xl:pt-36 pb-0">

                {/* Content Container */}
                <div className="flex flex-col items-center">
                    {/* Heading */}
                    <h2 className="font-black text-white leading-[1.2] font-sans tracking-tight drop-shadow-md text-[clamp(1.15rem,3vw,3.2rem)] 2xl:text-[clamp(3.5rem,4vw,6rem)] mb-5 lg:mb-6 xl:mb-8 2xl:mb-12 max-w-3xl lg:max-w-4xl xl:max-w-[52rem] 2xl:max-w-6xl">
                        Land Your <span className="text-[#A5F3FC] opacity-90">Dream Job</span> with Career<br className="hidden md:block" />
                        Panda's Single Strategy
                    </h2>

                    {/* Button */}
                    <button className="flex w-auto px-6 lg:px-7 xl:px-8 2xl:px-12 h-[40px] lg:h-[45px] xl:h-[50px] 2xl:h-[70px] items-center justify-center gap-[8px] lg:gap-[9px] xl:gap-[10px] 2xl:gap-[14px] border border-black bg-white text-sm md:text-base lg:text-lg xl:text-xl 2xl:text-2xl font-bold leading-[24px] lg:leading-[26px] xl:leading-[28px] 2xl:leading-[36px] text-[#0F1729] shadow-[4px_4px_0px_0px_#000000] lg:shadow-[4.5px_4.5px_0px_0px_#000000] xl:shadow-[5px_5px_0px_0px_#000000] 2xl:shadow-[7px_7px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000] z-20">
                        <span>Lets Started !</span>
                        <svg className="w-4 h-4 lg:w-4.5 lg:h-4.5 xl:w-5 xl:h-5 2xl:w-7 2xl:h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                    </button>
                </div>

                {/* Panda in Suit - Positioned at Bottom */}
                <div className="relative w-[220px] md:w-[280px] lg:w-[360px] xl:w-[420px] 2xl:w-[680px] mt-8 md:mt-auto lg:mt-9 xl:mt-10 2xl:mt-16 translate-y-3 lg:translate-y-3.5 xl:translate-y-4 2xl:translate-y-6">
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
