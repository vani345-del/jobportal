import backgroundImage from '../../assets/homepage/backgroundimage.png';
import suitpanda from '../../assets/homepage/suitpanda.png';

export default function StrategySection() {
    return (
        <section className="w-full relative h-[500px] md:h-[600px] flex items-center justify-center overflow-hidden">
            {/* Background Image */}
            <div className="absolute inset-0 z-0">
                <img
                    src={backgroundImage}
                    alt="Bamboo Forest"
                    className="w-full h-full object-cover"
                />
                {/* Dark Overlay to make text readable */}
                <div className="absolute inset-0 bg-black/40"></div>
            </div>

            <div className="relative z-10 flex flex-col items-center text-center px-4 md:px-8 mt-10">

                {/* Heading */}
                <h2 className="text-4xl md:text-5xl lg:text-6xl font-black text-white leading-tight mb-8 font-sans tracking-tight drop-shadow-lg">
                    Land Your <span className="text-[#86EFAC]">Dream Job</span> with Career<br />
                    Panda's Single Strategy
                </h2>

                {/* Button */}
                <button className="bg-white text-[#0F1729] font-extrabold text-lg px-8 py-3 rounded-md shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:translate-y-1 hover:shadow-none transition-all mb-[-20px] z-20">
                    Lets Started !
                </button>

                {/* Panda in Suit */}
                <div className="relative w-[280px] md:w-[340px] z-10">
                    <img
                        src={suitpanda}
                        alt="Panda in Suit"
                        className="w-full h-auto drop-shadow-2xl"
                    />
                </div>

            </div>
        </section>
    );
}
