import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

const cloudinaryBase = "https://res.cloudinary.com/dinjlr7se/image/upload/q_auto,f_auto"

// Dictionary of Cloudinary Public IDs. 
// Please update the values below with the exact filenames from your Cloudinary dashboard (including the random suffixes like '_sp6rls').
const heroImageIds = {
  herobg: "3cf3eec7-9e81-49e8-a016-e2012c0d08c0_3_1_vmemm1",
  readingPanda: "Adobe_Express_-_file_4_1_1_mgfqtk",
  sleepingPanda: "c0cef71c-6809-4680-b805-ff80a0873dcc_1_1_tkh79v",
  interviewPandas: "e23eaf54-dd4a-4dd4-ac84-3ac8d3fb92b9_2_1_1_dbqvcu",
  rockPanda: "0de0abe9-d6c8-4d6c-b3ff-c73ffd6db2e9_1_1_hwwdks",
  atsScore: "Group_13_xdumja",
  consultation: "fulloneonecomsultation_nbbmeo",
  applyJobs: "Group_2301_kjsnkp",
  atsBar1: "Property_1_Variant2_tdpysp",
  atsBar2: "Property_1_Variant4_atzero"
}

const herobg = `${cloudinaryBase}/${heroImageIds.herobg}`
const readingPanda = `${cloudinaryBase}/${heroImageIds.readingPanda}`
const sleepingPanda = `${cloudinaryBase}/${heroImageIds.sleepingPanda}`
const interviewPandas = `${cloudinaryBase}/${heroImageIds.interviewPandas}`
const rockPanda = `${cloudinaryBase}/${heroImageIds.rockPanda}`
const atsscore = `${cloudinaryBase}/${heroImageIds.atsScore}`
const consultation = `${cloudinaryBase}/${heroImageIds.consultation}`
const applyJobs = `${cloudinaryBase}/${heroImageIds.applyJobs}`
const atsBar1 = `${cloudinaryBase}/${heroImageIds.atsBar1}`
const atsBar2 = `${cloudinaryBase}/${heroImageIds.atsBar2}`
const atsBarOrange = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770109624/orangebar_jbevf8.png"

export default function Hero() {
  const [visible, setVisible] = useState(0)
  const [barFrame, setBarFrame] = useState(0)

  useEffect(() => {
    // Sequence: 0 (default) -> 1 (red) -> 2 (orange) -> 3 (green) -> stop
    // Delayed start to ensure the panda/bubble is fully visible first
    const t1 = setTimeout(() => setBarFrame(1), 2000)
    const t2 = setTimeout(() => setBarFrame(2), 3200)
    const t3 = setTimeout(() => setBarFrame(3), 4400)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
    }
  }, [])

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
    <section className="relative h-[calc(100dvh-64px)] lg:h-[calc(100dvh-80px)] min-h-[500px] flex flex-col overflow-hidden bg-[#fcfbf7] w-full">
      {/* Background Layer - Use -inset-1 to slightly overscan to prevent edge gaps */}
      <div
        className="absolute -inset-1 z-0 bg-cover bg-center opacity-100"
        style={{ backgroundImage: `url(${herobg})` }}
      />

      {/* Main Content Container */}
      <div className="relative z-10 w-full h-full flex flex-col items-center flex-1">

        {/* Upper Content: Text & CTA - Tightened vertical spacing for mobile safety */}
        {/* Upper Content: Text & CTA - Tightened vertical spacing for mobile safety */}
        <div className="hero-content-max-width flex flex-col justify-start min-[1440px]:justify-center min-[1440px]:flex-1 items-center text-center px-4 max-w-full sm:max-w-[640px] md:max-w-[800px] lg:max-w-[1100px] xl:max-w-[1240px] min-[1440px]:max-w-[1400px] 2xl:max-w-[1600px] min-[2000px]:max-w-[1800px] min-[2100px]:max-w-[2600px] mx-auto z-20 pt-4 sm:pt-4 md:pt-6 lg:pt-8 xl:pt-10 min-[1440px]:pt-0 mt-0 mb-2 sm:mb-8 lg:mb-10 min-[1440px]:mb-0">
          {/* Badge - Updated with new design specs */}
          <div className="hero-badge-large inline-flex items-center gap-[6px] sm:gap-[15px] rounded-full border border-gray-200/50 bg-[#A6A6A633] px-2 py-1 sm:px-[15px] sm:py-1 mb-1 sm:mb-2 min-[1440px]:mb-4 min-[2000px]:mb-8 min-[2100px]:mb-16 min-[2100px]:mt-6 shadow-sm xl:scale-100 min-[1440px]:scale-105 2xl:scale-110 min-[2000px]:scale-125 min-[2100px]:scale-[2.2]">
            <div className="flex -space-x-1 sm:-space-x-2">
              <img className="h-3.5 w-3.5 sm:h-6 sm:w-6 rounded-full border-2 border-white" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg" alt="" />
              <img className="h-3.5 w-3.5 sm:h-6 sm:w-6 rounded-full border-2 border-white" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg" alt="" />
              <img className="h-3.5 w-3.5 sm:h-6 sm:w-6 rounded-full border-2 border-white" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg" alt="" />
            </div>
            <span className="text-[8.5px] sm:text-[14px] leading-tight sm:leading-[28px] font-medium text-gray-800">
              Trusted by 100+ Global Professionals
            </span>
          </div>

          {/* Heading - Matched to Reference Image */}
          <h1 className="hero-title-large font-semibold tracking-[-0.01em] text-[#0F1729] mb-2 sm:mb-3 min-[1440px]:mb-4 min-[2000px]:mb-6 px-2 text-[26px] xs:text-[30px] sm:text-[2.2rem] md:text-[2.5rem] lg:text-[3.25rem] xl:text-[3.75rem] min-[1440px]:text-[4rem] min-[1600px]:text-[4.75rem] min-[2000px]:text-[5.5rem] min-[2100px]:text-[7rem] leading-[1.1] min-[1440px]:leading-[1.1] min-[2000px]:leading-[1.05] min-[2100px]:leading-[1.05]">
            <span className="block">
              Your Career with a <span className="hidden sm:inline">Little</span>
            </span>
            <span className="block">
              <span className="sm:hidden">Little </span><span className="text-[#059669]">Panda Magic</span>
              <span className="hidden sm:inline"> and AI.</span>
            </span>
            <span className="block sm:hidden">
              with AI.
            </span>
          </h1>

          {/* Subheading - Shortened for mobile to match reference */}
          <p className="hero-subtitle-large mx-auto mb-3 sm:mb-2 lg:mb-4 min-[1440px]:mb-6 min-[2000px]:mb-10 text-[#65758B] font-normal max-w-[45ch] sm:max-w-[50ch] lg:max-w-[60ch] 2xl:max-w-[65ch] min-[2100px]:max-w-[60ch] text-[9px] sm:text-[11px] md:text-[12px] lg:text-[14px] xl:text-[16px] min-[1440px]:text-[16px] min-[1600px]:text-[18px] min-[2000px]:text-[20px] min-[2100px]:text-[2rem] px-6 sm:px-6 leading-relaxed sm:leading-[1.5] tracking-tight sm:tracking-normal">
            The ultimate bamboo forest for global talent: Everything you need to climb the career canopy, crush your visa hurdles, and polish your resume
            <span className="hidden sm:inline"> —with a panda by your side</span>
          </p>

          {/* CTA Buttons - Matched to Reference */}
          <div className="flex flex-row justify-center gap-4 sm:gap-4 lg:gap-6 min-[1440px]:gap-8 2xl:gap-10 w-fit mx-auto px-2 sm:px-0 mt-1 sm:mt-1 xl:mt-2">
            <Link
              to="/signup"
              className="hero-btn-large h-9 sm:h-9 md:h-10 lg:h-12 min-[1440px]:h-12 min-[1600px]:h-14 min-[2000px]:h-16 min-[2100px]:h-32 px-5 sm:px-5 md:px-7 xl:px-10 min-[1440px]:px-10 min-[1600px]:px-12 min-[2000px]:px-14 min-[2100px]:px-24 flex items-center justify-center border-2 border-black bg-white text-[11px] sm:text-xs md:text-sm lg:text-base min-[1440px]:text-base min-[1600px]:text-lg min-[2000px]:text-xl min-[2100px]:text-5xl font-bold rounded-none shadow-[4px_4px_0px_0px_#000] sm:shadow-[2px_2px_0px_0px_#000] xl:shadow-[5px_5px_0px_0px_#000] 2xl:shadow-[6px_6px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0px_0px_#000] transition-all whitespace-nowrap"
            >
              Start Free trial
            </Link>
            <button className="hero-btn-large h-9 sm:h-9 md:h-10 lg:h-12 min-[1440px]:h-12 min-[1600px]:h-14 min-[2000px]:h-16 min-[2100px]:h-32 px-5 sm:px-5 md:px-7 xl:px-10 min-[1440px]:px-10 min-[1600px]:px-12 min-[2000px]:px-14 min-[2100px]:px-24 rounded-full border border-gray-300 bg-white text-[11px] sm:text-xs md:text-sm lg:text-base min-[1440px]:text-base min-[1600px]:text-lg min-[2000px]:text-xl min-[2100px]:text-5xl font-bold hover:bg-gray-50 transition-colors whitespace-nowrap">
              Watch Demo
            </button>
          </div>
        </div>

        {/* Lower Content: Panda Illustration Scene - Slightly larger pandas with boosted sleeping panda */}
        <div className="hero-illustration-height relative w-full h-[20vh] sm:h-[28vh] 2xl:h-[45vh] min-[2100px]:h-[40vh] min-h-[150px] max-h-[200px] sm:max-h-[280px] 2xl:max-h-[600px] min-[2100px]:max-h-[800px] max-w-[2200px] min-[2100px]:max-w-none pointer-events-none z-10 px-[4%] mt-auto mb-1">

          {/* Reading Panda (Left) */}
          <div
            className={`absolute left-[0%] sm:left-[5%] bottom-[2%] sm:bottom-[5%] transition-all duration-700 ${visible >= 1 ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-95'
              }`}
            style={{ width: 'clamp(80px, 13vw, 420px)' }}
          >
            <img src={readingPanda} alt="Reading" className="w-full h-auto drop-shadow-xl" />
            {/* ATS Score Bubble */}
            <div className="absolute -top-[12%] sm:-top-[20%] left-[12%] sm:left-[25%]" style={{ width: 'clamp(50px, 9vw, 240px)' }}>
              <div className="relative w-full h-full">
                <img src={atsscore} alt="ATS Score" className="w-full h-auto drop-shadow-lg" />
                {/* Animated Bar Overlay */}
                {barFrame > 0 && (
                  <img
                    src={barFrame === 1 ? atsBar1 : barFrame === 2 ? atsBarOrange : atsBar2}
                    alt="Progress"
                    className="absolute left-1/2 -translate-x-1/2 bottom-[50%] w-[76%] h-auto transition-opacity duration-500"
                  />
                )}
              </div>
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
            <div className="absolute -top-[20%] sm:-top-[35%] left-1/2 -translate-x-1/2" style={{ width: 'clamp(100px, 18vw, 500px)' }}>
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
