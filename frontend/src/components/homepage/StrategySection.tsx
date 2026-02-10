const backgroundImage = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770374407/Image_1_arimyc.png";

const suitpanda = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770374275/suitpanda_gifjo1.png";

export default function StrategySection() {
    return (
        <section className="w-full relative min-h-[350px] md:min-h-[400px] lg:min-h-[350px] xl:min-h-[400px] 2xl:min-h-[650px] flex items-center justify-center overflow-hidden">
            {/* Background Image */}
            <div className="absolute inset-0 z-0">
                <img
                    src={backgroundImage}
                    alt="Bamboo Forest"
                    className="w-full h-full object-cover"
                />
            </div>

            <div className="relative z-10 flex flex-col items-center text-center px-3 md:px-5 lg:px-7 xl:px-9 2xl:px-16 w-full h-full justify-between pt-8 md:pt-10 lg:pt-6 xl:pt-8 2xl:pt-20 pb-0">

                {/* Content Container */}
                <div className="flex flex-col items-center">
                    {/* Heading */}
                    <h2 className="font-black text-white leading-[1.2] font-sans tracking-tight drop-shadow-md text-[clamp(1.5rem,2.5vw,2.5rem)] lg:text-[1.6rem] xl:text-[2.2rem] 2xl:text-[4.5rem] mb-4 lg:mb-3 xl:mb-4 2xl:mb-8 max-w-2xl lg:max-w-3xl xl:max-w-4xl 2xl:max-w-6xl">
                        Land Your <span className="text-transparent bg-clip-text bg-[radial-gradient(50%_50%_at_50%_50%,#42880B_0%,#FFFFFF_100%)] opacity-90">Dream Job</span> with Career<br />
                        Panda's Single Strategy
                    </h2>

                    {/* Button */}
                    <button className="flex w-auto px-5 lg:px-5 xl:px-6 2xl:px-10 h-[35px] lg:h-[32px] xl:h-[38px] 2xl:h-[56px] items-center justify-center gap-[6px] lg:gap-[6px] xl:gap-[8px] 2xl:gap-[12px] border border-black bg-white text-sm md:text-base lg:text-sm xl:text-lg 2xl:text-2xl font-bold leading-normal text-[#0F1729] shadow-[3px_3px_0px_0px_#000000] lg:shadow-[3px_3px_0px_0px_#000000] xl:shadow-[4px_4px_0px_0px_#000000] 2xl:shadow-[6px_6px_0px_0px_#000000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[1px_1px_0px_0px_#000000] z-20">
                        <span>Lets Started !</span>
                        <svg className="w-3.5 h-3.5 lg:w-3.5 lg:h-3.5 xl:w-4.5 xl:h-4.5 2xl:w-6 2xl:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                    </button>
                </div>

                {/* Panda in Suit - Positioned at Bottom */}
                <div className="relative w-[180px] md:w-[240px] lg:w-[200px] xl:w-[260px] 2xl:w-[500px] mt-6 md:mt-auto lg:mt-3 xl:mt-5 2xl:mt-10 translate-y-3 lg:translate-y-3 xl:translate-y-4 2xl:translate-y-6">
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
