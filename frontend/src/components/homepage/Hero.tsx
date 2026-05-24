import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import YouTubeModal from './YouTubeModal'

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
  const [animationsReady, setAnimationsReady] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    const timers: number[] = []

    const queue = (callback: () => void, delay: number) => {
      const timer = window.setTimeout(callback, delay)
      timers.push(timer)
    }

    const waitForReady = () => {
      const isUserSyncing = document.body?.dataset?.userSyncing === 'true'
      const isDocumentReady = document.readyState === 'complete'
      const isPageVisible = document.visibilityState === 'visible'

      if (!isUserSyncing && isDocumentReady && isPageVisible) {
        queue(() => {
          if (!cancelled) setAnimationsReady(true)
        }, 250)
        return
      }

      queue(waitForReady, 120)
    }

    waitForReady()

    return () => {
      cancelled = true
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [])

  useEffect(() => {
    if (!animationsReady) return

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
  }, [animationsReady])

  useEffect(() => {
    if (!animationsReady) return

    const t = [
      setTimeout(() => setVisible(1), 400),
      setTimeout(() => setVisible(2), 900),
      setTimeout(() => setVisible(3), 1400),
      setTimeout(() => setVisible(4), 1900),
    ]
    return () => t.forEach(clearTimeout)
  }, [animationsReady])

  return (
    <section className="relative h-[calc(100dvh-64px)] lg:h-[calc(100dvh-80px)] min-h-[500px] flex flex-col overflow-hidden bg-[#fcfbf7] w-full">
      {/* Background Layer - Use -inset-1 to slightly overscan to prevent edge gaps */}
      <div
        className="absolute -inset-1 z-0 bg-cover bg-center opacity-100"
        style={{ backgroundImage: `url(${herobg})` }}
      />

      {/* Main Content Container */}
      <div className="relative z-10 w-full h-full flex flex-col items-center flex-1">

        {/* Upper Content: Text & CTA */}
        <div className="hero-content-max-width hero-content-spacing-lock flex flex-col justify-start items-center text-center px-4 max-w-full sm:max-w-[640px] md:max-w-[800px] lg:max-w-[1000px] xl:max-w-[1100px] mx-auto z-20 mt-2 sm:mt-3 md:mt-4 lg:mt-5 xl:mt-6">
          {/* Badge - Updated with new design specs */}
          <div className="hero-badge-large inline-flex items-center gap-[6px] sm:gap-[15px] rounded-full border border-gray-200/50 bg-[#A6A6A633] px-2 py-1 sm:px-[15px] sm:py-1 mb-1 sm:mb-2 shadow-sm xl:scale-100">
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
          <h1 className="hero-title-large font-semibold tracking-[-0.01em] text-[#0F1729] mb-2 sm:mb-3 px-2 text-[28px] xs:text-[32px] sm:text-[2.35rem] md:text-[2.65rem] lg:text-[2.9rem] xl:text-[3.15rem] leading-[1.1]">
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
          <p className="hero-subtitle-large mx-auto mb-3 sm:mb-2 lg:mb-4 text-[#65758B] font-normal max-w-[45ch] sm:max-w-[50ch] lg:max-w-[60ch] text-[10px] sm:text-[12px] md:text-[13px] lg:text-[14px] xl:text-[15px] px-6 sm:px-6 leading-relaxed sm:leading-[1.5] tracking-tight sm:tracking-normal">
            The ultimate bamboo forest for global talent: Everything you need to climb the career canopy, crush your visa hurdles, and polish your resume
            <span className="hidden sm:inline"> - with a panda by your side</span>
          </p>

          {/* CTA Buttons - Matched to Reference */}
          <div className="flex flex-row justify-center gap-4 sm:gap-4 lg:gap-6 w-fit mx-auto px-2 sm:px-0 mt-1 sm:mt-1 xl:mt-2">
            <Link
              to="/register"
              className="hero-btn-large h-9 sm:h-9 md:h-10 lg:h-12 px-5 sm:px-5 md:px-7 xl:px-10 flex items-center justify-center border-2 border-black bg-white text-[11px] sm:text-xs md:text-sm lg:text-base font-bold rounded-none shadow-[4px_4px_0px_0px_#000] sm:shadow-[2px_2px_0px_0px_#000] xl:shadow-[5px_5px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0px_0px_#000] transition-all whitespace-nowrap"
            >
              Start Free trial
            </Link>
            <button
              onClick={() => setIsModalOpen(true)}
              className="hero-btn-large h-9 sm:h-9 md:h-10 lg:h-12 px-5 sm:px-5 md:px-7 xl:px-10 rounded-full border border-gray-300 bg-white text-[11px] sm:text-xs md:text-sm lg:text-base font-bold hover:bg-gray-50 transition-colors whitespace-nowrap">
              Watch Demo
            </button>
          </div>
        </div>

        {/* Lower Content: Panda Illustration Scene - Slightly larger pandas with boosted sleeping panda */}
        <div className="hero-illustration-height relative w-full h-[20vh] sm:h-[28vh] min-h-[150px] max-h-[200px] sm:max-h-[280px] max-w-[2200px] pointer-events-none z-10 px-[4%] mt-auto mb-1">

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
            <div className="absolute top-[4%] left-[8%]" style={{ width: 'clamp(60px, 10vw, 220px)' }}>
              <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1779614683/Group_25_syiu11.png" alt="Consultation" className="w-full h-auto drop-shadow-lg" />
            </div>
          </div>

          {/* Rock Panda (Right) */}
          <div
            className={`absolute right-[0%] sm:right-[4%] bottom-[2%] sm:bottom-[5%] transition-all duration-700 ${visible >= 4 ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-95'
              }`}
            style={{ width: 'clamp(120px, 18.5vw, 600px)' }}
          >
            <img src={rockPanda} alt="Rock" className="w-full h-auto drop-shadow-xl" />
            {/* Custom Bubble */}
            <div className="absolute -top-[12%] sm:-top-[15%] -left-[15%] sm:-left-[10%]" style={{ width: 'clamp(65px, 10vw, 260px)' }}>
              <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1779614683/Frame_188_zxqq22.png" alt="Feature" className="w-full h-auto drop-shadow-lg" />
            </div>
          </div>

        </div>

      </div>

      {/* YouTube Demo Modal */}
      <YouTubeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        videoId="9u3_S9OBm7U"
        title="CareerPanda - Watch Demo"
      />
    </section>
  )
}

