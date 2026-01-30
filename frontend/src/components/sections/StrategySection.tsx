import backgroundImage from '../../assets/homepage/backgroundimage.png';
import suitpanda from '../../assets/homepage/suitpanda.png';

export default function StrategySection() {
    return (
        <section className="w-full relative min-h-[500px] md:min-h-[600px] lg:min-h-[660px] xl:min-h-[720px] 2xl:min-h-[840px] flex items-center justify-center overflow-hidden">
            {/* Background Image */}
            <div className="absolute inset-0 z-0">
                <img
                    src={backgroundImage}
                    alt="Bamboo Forest"
                    className="w-full h-full object-cover"
                />
            </div>

            <div className="relative z-10 flex flex-col items-center text-center px-4 md:px-8 lg:px-10 xl:px-12 2xl:px-16 w-full h-full justify-between pt-16 md:pt-20 lg:pt-24 xl:pt-28 2xl:pt-36 pb-0">

                {/* Content Container */}
                <div className="flex flex-col items-center">
                    {/* Heading */}
                    <h2 className="text-3xl md:text-5xl lg:text-[62px] xl:text-[68px] 2xl:text-[84px] font-black text-white leading-[1.2] mb-8 lg:mb-9 xl:mb-10 2xl:mb-12 font-sans tracking-tight drop-shadow-md max-w-4xl lg:max-w-[60rem] xl:max-w-5xl 2xl:max-w-6xl">
                        Land Your <span className="text-[#A5F3FC] opacity-90">Dream Job</span> with Career<br className="hidden md:block" />
                        Panda's Single Strategy
                    </h2>

                    {/* Button */}
                    <button className="flex w-auto px-8 lg:px-9 xl:px-10 2xl:px-12 h-[50px] lg:h-[55px] xl:h-[60px] 2xl:h-[70px] items-center justify-center gap-[10px] lg:gap-[11px] xl:gap-[12px] 2xl:gap-[14px] border border-black bg-white text-base md:text-lg lg:text-[19px] xl:text-xl 2xl:text-2xl font-bold leading-[28px] lg:leading-[30px] xl:leading-[32px] 2xl:leading-[36px] text-[#0F1729] shadow-[5px_5px_0px_0px_#000000] lg:shadow-[5.5px_5.5px_0px_0px_#000000] xl:shadow-[6px_6px_0px_0px_#000000] 2xl:shadow-[7px_7px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000] z-20">
                        <span>Lets Started !</span>
                        <svg className="w-5 h-5 lg:w-5.5 lg:h-5.5 xl:w-6 xl:h-6 2xl:w-7 2xl:h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                    </button>
                </div>

                {/* Panda in Suit - Positioned at Bottom */}
                <div className="relative w-[280px] md:w-[360px] lg:w-[480px] xl:w-[540px] 2xl:w-[680px] mt-12 md:mt-auto lg:mt-13 xl:mt-14 2xl:mt-16 translate-y-4 lg:translate-y-4.5 xl:translate-y-5 2xl:translate-y-6">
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
