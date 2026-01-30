import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import herobg from '../../assets/homepage/herobg.png'
import readingPanda from '../../assets/homepage/readingpanda.png'
import sleepingPanda from '../../assets/homepage/sleepingpanda.png'
import interviewPandas from '../../assets/homepage/interviewpandas.png'
import rockPanda from '../../assets/homepage/pandaontherock.png'
import atsscore from '../../assets/homepage/atsscore.png'
import consultation from '../../assets/homepage/fullconsultation.png'
import applyJobs from '../../assets/homepage/applyjobs.png'

export default function Hero() {
  const [visible, setVisible] = useState(0)

  useEffect(() => {
    const t = [
      setTimeout(() => setVisible(1), 400),
      setTimeout(() => setVisible(2), 900),
      setTimeout(() => setVisible(3), 1400),
      setTimeout(() => setVisible(4), 1900),
    ]
    return () => t.forEach(clearTimeout)
  }, [])

  return (
    <section className="relative h-[calc(100vh-64px)] lg:h-[calc(100vh-80px)] min-h-[500px] flex flex-col overflow-hidden bg-[#fcfbf7] w-full">
      {/* Background Layer - Use -inset-1 to slightly overscan to prevent edge gaps */}
      <div
        className="absolute -inset-1 z-0 bg-cover bg-center opacity-100"
        style={{ backgroundImage: `url(${herobg})` }}
      />

      {/* Main Content Container */}
      <div className="relative z-10 w-full h-full flex flex-col items-center flex-1">

        {/* Upper Content: Text & CTA - Improved vertical centering for mobile and fluid typography */}
        <div className="flex-1 flex flex-col justify-center sm:justify-start items-center text-center px-4 max-w-[1200px] xl:max-w-[1400px] 2xl:max-w-[2000px] mx-auto z-20 pt-12 sm:pt-6 lg:pt-8 xl:pt-12 2xl:pt-20 mt-0">
          {/* Badge - Updated with new design specs */}
          <div className="inline-flex items-center gap-[6px] sm:gap-[15px] rounded-full border border-gray-200/50 bg-[#A6A6A633] px-2 py-1 sm:px-[15px] sm:py-1 mb-1 sm:mb-2 shadow-sm xl:scale-110 2xl:scale-150">
            <div className="flex -space-x-1 sm:-space-x-2">
              <img className="h-3.5 w-3.5 sm:h-6 sm:w-6 rounded-full border-2 border-white" src="https://i.pravatar.cc/100?img=12" alt="" />
              <img className="h-3.5 w-3.5 sm:h-6 sm:w-6 rounded-full border-2 border-white" src="https://i.pravatar.cc/100?img=33" alt="" />
              <img className="h-3.5 w-3.5 sm:h-6 sm:w-6 rounded-full border-2 border-white" src="https://i.pravatar.cc/100?img=5" alt="" />
            </div>
            <span className="text-[8.5px] sm:text-[14px] leading-tight sm:leading-[28px] font-medium text-gray-800">
              Trusted by 100+ Global Professionals
            </span>
          </div>

          {/* Heading - Matched to Reference Image */}
          <h1 className="font-semibold tracking-[-0.01em] text-[#0F1729] mb-4 sm:mb-2 px-2 text-[clamp(1.15rem,3.8vw,4rem)] 2xl:text-[clamp(4.5rem,4.5vw,7.5rem)] leading-[1.125]">
            <span className="block">
              Your Career with a <span className="hidden sm:inline">Little</span>
            </span>
            <span className="block">
              <span className="sm:hidden">Little </span>Panda <span className="text-[#059669]">Magic</span>
              <span className="hidden sm:inline"> and AI.</span>
            </span>
            <span className="block sm:hidden">
              with AI.
            </span>
          </h1>

          {/* Subheading - Shortened for mobile to match reference */}
          <p className="mx-auto mb-6 sm:mb-2 text-[#65758B] font-normal max-w-[45ch] sm:max-w-[60ch] 2xl:max-w-[80ch] text-[10px] sm:text-[14px] xl:text-[18px] 2xl:text-[26px] px-6 sm:px-6 leading-relaxed sm:leading-[1.285] tracking-tight sm:tracking-normal">
            The ultimate bamboo forest for global talent: Everything you need to climb the career canopy, crush your visa hurdles, and polish your resume
            <span className="hidden sm:inline"> —with a panda by your side</span>
          </p>

          {/* CTA Buttons - Matched to Reference */}
          <div className="flex flex-row justify-center gap-4 sm:gap-4 xl:gap-6 2xl:gap-8 w-fit mx-auto px-2 sm:px-0 mt-2 sm:mt-2 xl:mt-4">
            <Link
              to="/signup"
              className="h-9 sm:h-10 xl:h-12 2xl:h-16 px-5 sm:px-7 xl:px-10 2xl:px-14 flex items-center justify-center border-2 border-black bg-white text-[11px] sm:text-sm xl:text-base 2xl:text-xl font-bold rounded-none shadow-[4px_4px_0px_0px_#000] sm:shadow-[2px_2px_0px_0px_#000] xl:shadow-[4px_4px_0px_0px_#000] 2xl:shadow-[6px_6px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0px_0px_#000] transition-all whitespace-nowrap"
            >
              Start Free trial
            </Link>
            <button className="h-9 sm:h-10 xl:h-12 2xl:h-16 px-5 sm:px-7 xl:px-10 2xl:px-14 rounded-full border border-gray-300 bg-white text-[11px] sm:text-sm xl:text-base 2xl:text-xl font-bold hover:bg-gray-50 transition-colors whitespace-nowrap">
              Watch Demo
            </button>
          </div>
        </div>

        {/* Lower Content: Panda Illustration Scene - Slightly larger pandas with boosted sleeping panda */}
        <div className="relative w-full h-[22vh] sm:h-[28vh] 2xl:h-[45vh] min-h-[150px] max-h-[200px] sm:max-h-[280px] 2xl:max-h-[600px] max-w-[2200px] pointer-events-none z-10 px-[4%] mt-auto mb-1">

          {/* Reading Panda (Left) */}
          <div
            className={`absolute left-[0%] sm:left-[5%] bottom-[2%] sm:bottom-[5%] transition-all duration-700 ${visible >= 1 ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-95'
              }`}
            style={{ width: 'clamp(80px, 13vw, 420px)' }}
          >
            <img src={readingPanda} alt="Reading" className="w-full h-auto drop-shadow-xl" />
            {/* ATS Score Bubble */}
            <div className="absolute -top-[15%] sm:-top-[20%] left-[10%] sm:left-[25%]" style={{ width: 'clamp(50px, 9vw, 240px)' }}>
              <img src={atsscore} alt="ATS Score" className="w-full h-auto drop-shadow-lg" />
            </div>
          </div>

          {/* Sleeping Panda (Middle Left) - Increased size across all devices */}
          <div
            className={`absolute hidden sm:block left-[25%] lg:left-[30%] bottom-[4%] transition-all duration-700 ${visible >= 2 ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-95'
              }`}
            style={{ width: 'clamp(75px, 13vw, 350px)' }}
          >
            <img src={sleepingPanda} alt="Sleeping" className="w-full h-auto drop-shadow-xl" />
          </div>

          {/* 1:1 Consultation (Centered on Mobile) */}
          <div
            className={`absolute left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-[30%] lg:right-[35%] bottom-[2%] sm:bottom-[5%] transition-all duration-700 ${visible >= 3 ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-95'
              }`}
            style={{ width: 'clamp(100px, 15.5vw, 500px)' }}
          >
            <img src={interviewPandas} alt="Interview" className="w-full h-auto drop-shadow-xl" />
            <div className="absolute -top-[25%] sm:-top-[30%] left-1/2 -translate-x-1/2" style={{ width: 'clamp(65px, 11vw, 300px)' }}>
              <img src={consultation} alt="Consultation" className="w-full h-auto drop-shadow-lg" />
            </div>
          </div>

          {/* Rock Panda (Right) */}
          <div
            className={`absolute right-[0%] sm:right-[4%] bottom-[2%] sm:bottom-[5%] transition-all duration-700 ${visible >= 4 ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-95'
              }`}
            style={{ width: 'clamp(120px, 18.5vw, 600px)' }}
          >
            <img src={rockPanda} alt="Rock" className="w-full h-auto drop-shadow-xl" />
            {/* Apply Jobs Bubble */}
            <div className="absolute -top-[12%] sm:-top-[15%] -left-[15%] sm:-left-[10%]" style={{ width: 'clamp(65px, 10vw, 260px)' }}>
              <img src={applyJobs} alt="Apply Jobs" className="w-full h-auto drop-shadow-lg" />
            </div>
          </div>

        </div>

      </div>
    </section>
  )
}
