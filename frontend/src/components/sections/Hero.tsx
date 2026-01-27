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
    <section className="relative min-h-screen min-h-[100svh] overflow-hidden bg-[#fcfbf7]">

      {/* Background */}
      <div
        className="absolute inset-0 z-0 bg-cover bg-bottom"
        style={{ backgroundImage: `url(${herobg})` }}
      />

      {/* Content */}
      <div className="relative z-10 max-w-[1200px] mx-auto px-6 pt-[clamp(4rem,10vh,8rem)] text-center">

        {/* Badge */}
        <div className="inline-flex items-center gap-3 rounded-full border bg-white/80 px-4 py-1.5 backdrop-blur mb-6">
          <div className="flex -space-x-2">
            <img className="h-6 w-6 rounded-full border" src="https://i.pravatar.cc/100?img=12" />
            <img className="h-6 w-6 rounded-full border" src="https://i.pravatar.cc/100?img=33" />
            <img className="h-6 w-6 rounded-full border" src="https://i.pravatar.cc/100?img=5" />
          </div>
          <span className="text-[clamp(0.65rem,1vw,0.75rem)] font-semibold">
            Trusted by 100+ Global Professionals
          </span>
        </div>

        {/* Heading */}
        <h1
          className="font-semibold tracking-tight text-[#0F1729] mb-6"
          style={{
            fontSize: 'clamp(2.2rem,5vw,4.5rem)',
            lineHeight: '1.1',
          }}
        >
          Your Career with a Little <br className="hidden md:block" />
          Panda <span className="text-[#059669]">Magic</span> and AI
        </h1>

        {/* Subheading */}
        <p
          className="mx-auto mb-8 text-[#65758B] font-medium"
          style={{
            maxWidth: '42ch',
            fontSize: 'clamp(1rem,1.6vw,1.15rem)',
          }}
        >
          The ultimate bamboo forest for global talent — climb your career canopy,
          crush visa hurdles, and polish your resume with a panda by your side.
        </p>

        {/* CTA */}
        <div className="flex flex-wrap justify-center gap-4">
          <Link
            to="/signup"
            className="h-12 min-w-[160px] flex items-center justify-center border-2 border-black bg-white font-bold rounded-lg shadow-[4px_4px_0px_0px_#000] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#000]"
          >
            Start Free Trial
          </Link>
          <button className="h-12 min-w-[160px] rounded-lg border bg-white font-bold hover:bg-gray-50">
            Watch Demo
          </button>
        </div>
      </div>

      {/* Panda Layer */}
      <div className="relative z-10 mt-[clamp(2rem,6vh,4rem)] h-[clamp(280px,45vh,520px)] max-w-[1600px] mx-auto">

        {/* Reading Panda */}
        <div
          className={`absolute left-[5%] bottom-0 transition-all duration-700 ${
            visible >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'
          }`}
          style={{ width: 'clamp(180px,18vw,320px)' }}
        >
          <img src={readingPanda} />
          <img
            src={atsscore}
            className="absolute -top-[25%] left-[40%]"
            style={{ width: 'clamp(120px,10vw,200px)' }}
          />
        </div>

        {/* Sleeping Panda */}
        <div
          className={`absolute left-1/3 bottom-0 transition-all duration-700 ${
            visible >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'
          }`}
          style={{ width: 'clamp(160px,15vw,260px)' }}
        >
          <img src={sleepingPanda} />
        </div>

        {/* Interview Panda */}
        <div
          className={`absolute right-1/3 bottom-0 transition-all duration-700 ${
            visible >= 3 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'
          }`}
          style={{ width: 'clamp(200px,20vw,360px)' }}
        >
          <img src={interviewPandas} />
          <img
            src={consultation}
            className="absolute -top-[30%] left-1/2 -translate-x-1/2"
            style={{ width: 'clamp(140px,12vw,240px)' }}
          />
        </div>

        {/* Rock Panda */}
        <div
          className={`absolute right-[4%] bottom-0 transition-all duration-700 ${
            visible >= 4 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'
          }`}
          style={{ width: 'clamp(220px,22vw,380px)' }}
        >
          <img src={rockPanda} />
          <img
            src={applyJobs}
            className="absolute -top-[20%] -left-[15%]"
            style={{ width: 'clamp(120px,10vw,200px)' }}
          />
        </div>
      </div>
    </section>
  )
}
