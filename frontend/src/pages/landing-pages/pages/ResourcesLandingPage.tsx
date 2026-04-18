import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import CompanyLogos from '../../../components/homepage/CompanyLogos';
import SuccessStories from '../../../components/homepage/SuccessStories';
import FaqSection from '../../../components/homepage/FaqSection';
import { formatUtcToLocal } from '../../../lib/dateTime';
import { fetchPublicArticles, type Post } from '../../resources/services/resourceService';

interface ResourceQuestionCard {
  title: string;
  description: string;
  badge: string;
  date: string;
  reads: string;
  questions: string;
  href?: string;
}

const ResourcesPage = () => {
  const resourcesFaqs = [
    {
      question: "What types of resources are available on CareerPanda?",
      answer: "We offer a comprehensive collection of resources including interview questions for various domains (Blockchain, AI/ML, Cloud & DevOps), video tutorials, article picks, career guides, company-specific hiring information, and curated learning paths to help you prepare for your dream job."
    },
    {
      question: "Are the interview questions updated regularly?",
      answer: "Yes! Our team continuously updates our database with the latest interview questions from real candidates who've recently interviewed at top tech companies. We add new questions weekly and ensure all content reflects current industry trends and requirements."
    },
    {
      question: "How can I access job openings at tech giants?",
      answer: "In our 'Big Leagues, Big Dreams' section, you'll find curated job openings from leading tech companies like Amazon, Microsoft, Tesla, Netflix, and more. Each company card shows active positions, required skills, and direct links to their career pages."
    },
    {
      question: "Can I filter resources by experience level or domain?",
      answer: "Absolutely! You can filter resources by branch/domain, experience level (Fresher, 1-3 Years, 3+ Years), technology stack, and company. Use our filter options at the top of each section to find resources that match your specific needs."
    },
    {
      question: "Are these resources free or do I need a subscription?",
      answer: "We offer a mix of free and premium resources. Basic interview questions, company information, and select articles are free. Premium features include in-depth video tutorials, personalized learning paths, mock interviews, and exclusive company insights."
    },
    {
      question: "How can these resources help me prepare for interviews?",
      answer: "Our resources cover the complete interview preparation journey - from understanding company cultures and role requirements to practicing technical questions and behavioral scenarios. With 500+ interview questions and real candidate experiences, you'll be well-prepared for any interview."
    }
  ];

  const companies = [
    {
      name: "Amazon",
      logo: "https://res.cloudinary.com/dinjlr7se/image/upload/v1775130000/amazon-logo.png",
      tags: ["Ecommerce", "Cloud Service", "Software", "Digital Service"],
      badge: "Actively Hiring",
      badgeColor: "bg-emerald-50 text-emerald-600",
      positions: [
        { role: "Sales", count: 23 },
        { role: "Cloud Service", count: 54 },
        { role: "Software engineer", count: 44 },
        { role: "Digital Marketing", count: 32 }
      ]
    },
    {
      name: "MasterCard",
      logo: "https://res.cloudinary.com/dinjlr7se/image/upload/v1775130000/mastercard-logo.png",
      tags: ["Ecommerce", "Cloud Service", "Software", "Digital Service"],
      badge: "Actively Hiring",
      badgeColor: "bg-emerald-50 text-emerald-600",
      positions: [
        { role: "Sales", count: 23 },
        { role: "Cloud Service", count: 54 },
        { role: "Software engineer", count: 44 },
        { role: "Digital Marketing", count: 32 }
      ]
    },
    {
      name: "Tesla",
      logo: "https://res.cloudinary.com/dinjlr7se/image/upload/v1775130000/tesla-logo.png",
      tags: ["Ecommerce", "Cloud Service", "Software", "Digital Service"],
      badge: "Actively Hiring",
      badgeColor: "bg-emerald-50 text-emerald-600",
      positions: [
        { role: "Sales", count: 23 },
        { role: "Cloud Service", count: 54 },
        { role: "Software engineer", count: 44 },
        { role: "Digital Marketing", count: 32 }
      ]
    },
    {
      name: "Microsoft",
      logo: "https://res.cloudinary.com/dinjlr7se/image/upload/v1775130000/microsoft-logo.png",
      tags: ["Ecommerce", "Cloud Service", "Software", "Digital Service"],
      badge: "Actively Hiring",
      badgeColor: "bg-emerald-50 text-emerald-600",
      positions: [
        { role: "Sales", count: 23 },
        { role: "Cloud Service", count: 54 },
        { role: "Software engineer", count: 44 },
        { role: "Digital Marketing", count: 32 }
      ]
    },
    {
      name: "Netflix",
      logo: "https://res.cloudinary.com/dinjlr7se/image/upload/v1775130000/netflix-logo.png",
      tags: ["Ecommerce", "Cloud Service", "Software", "Digital Service"],
      badge: "Actively Hiring",
      badgeColor: "bg-emerald-50 text-emerald-600",
      positions: [
        { role: "Design", count: 23 },
        { role: "Sales", count: 54 },
        { role: "Social Marketing", count: 44 },
        { role: "Digital Marketing", count: 32 }
      ]
    },
    {
      name: "Amazon",
      logo: "https://res.cloudinary.com/dinjlr7se/image/upload/v1775130000/amazon-logo.png",
      tags: ["Ecommerce", "Cloud Service", "Software", "Digital Service"],
      badge: "Actively Hiring",
      badgeColor: "bg-emerald-50 text-emerald-600",
      positions: [
        { role: "Sales", count: 23 },
        { role: "Cloud Service", count: 54 },
        { role: "Software engineer", count: 44 },
        { role: "Digital Marketing", count: 32 }
      ]
    }
  ];

  const questionCards: ResourceQuestionCard[] = [
    {
      title: "BlockChain Fundamental Interview Questions",
      description: "Blockchain technology has become one of the most talked-about innovations in recent years. It...",
      badge: "Read Now",
      date: "Feb 15, 2025",
      reads: "22 mins Read",
      questions: "51 Questions",
      href: "/resources/articles"
    },
    {
      title: "AI & Machine Learning Essentials",
      description: "Brush up on core AI and ML concepts, practical usecases, and top tips to impress in interviews for data science...",
      badge: "Read Now",
      date: "07 Docs Read",
      reads: "",
      questions: "51 Docs",
      href: "/resources/articles"
    },
    {
      title: "Cloud & DevOps Fundamentals",
      description: "Master cloud platforms, CICD pipelines, and operational practices that optimize both perf...",
      badge: "Read Now",
      date: "Feb 15, 2025",
      reads: "42 mins Read",
      questions: "51 Things",
      href: "/resources/articles"
    }
  ];

  const resourceHeroCards = [
    {
      title: 'Article Picks',
      description: 'Handpicked reads to spark ideas and boost your skills.',
      image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1775128571/Frame_4524_eqqlxf.png',
      tilt: 'md:-rotate-[6deg]',
      lift: '',
      href: '/resources/articles',
    },
    {
      title: 'Tech giants Openings',
      description: 'Handpicked leads to spark ideas and boost your skills.',
      image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1775128571/Frame_4524_1_avnt4y.png',
      tilt: '',
      lift: 'md:-translate-y-2',
      href: '/resources/rankings',
    },
    {
      title: 'Interview Hook-ups',
      description: 'Handpicked reads to spark ideas and boost your skills.',
      image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1775128571/Frame_4524_2_dxutxt.png',
      tilt: 'md:rotate-[6deg]',
      lift: '',
      href: '/resources/interviews',
    },
  ];

  const stats = [
    {
      icon: (
        <img 
          src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775187932/team_18282962_1_j6nkch.png" 
          alt="Interview Questions" 
          className="w-16 h-16 lg:w-20 lg:h-20 object-contain"
        />
      ),
      value: "500+",
      label: "Interview Questions"
    },
    {
      icon: (
        <img 
          src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775187932/coordination_1_qcuajd.png" 
          alt="Session Completed" 
          className="w-16 h-16 lg:w-20 lg:h-20 object-contain"
        />
      ),
      value: "10,000+",
      label: "Session Completed"
    },
    {
      icon: (
        <img 
          src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775187932/rating_8781796_1_nmvk1t.png" 
          alt="People Rating" 
          className="w-16 h-16 lg:w-20 lg:h-20 object-contain"
        />
      ),
      value: "4.8",
      label: "People Rating"
    },
    {
      icon: (
        <img 
          src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775187932/award_1_b0c5hc.png" 
          alt="Career Resources" 
          className="w-16 h-16 lg:w-20 lg:h-20 object-contain"
        />
      ),
      value: "5+",
      label: "Career Resources"
    }
  ];

  const [latestArticles, setLatestArticles] = useState<Post[]>([]);

  useEffect(() => {
    let isMounted = true;

    fetchPublicArticles({ page: 1, limit: 3 })
      .then((response) => {
        if (isMounted) {
          setLatestArticles(response.data ?? []);
        }
      })
      .catch(() => {
        if (isMounted) {
          setLatestArticles([]);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const questionCardsToShow: ResourceQuestionCard[] =
    latestArticles.length === 0
      ? questionCards
      : latestArticles.map((article) => ({
          title: article.title,
          description: article.excerpt?.trim() || 'Explore this latest career resource article.',
          badge: 'Read Now',
          date: formatUtcToLocal(article.publishedAt ?? article.createdOn, { format: 'DD MMM, YYYY' }) || 'Recently posted',
          reads: `${article.readTimeMinutes ?? 5} mins Read`,
          questions: article.postTerms?.length ? `${article.postTerms.length} Topics` : 'Career Article',
          href: article.slug ? `/resources/articles/${article.slug}` : '/resources/articles',
        }));

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#000000] selection:bg-gray-800 selection:text-white overflow-x-hidden flex flex-col">
      <Navbar />

      {/* Hero Section */}
      <section className="w-full pt-2 sm:pt-4 md:pt-6 flex flex-col items-center justify-start pb-0 px-[clamp(1rem,4vw,3rem)]">
        <div className="max-w-[1280px] w-full mx-auto flex flex-col items-center text-center">
          
          {/* Badge */}
          <div className="inline-flex items-center gap-[6px] sm:gap-[10px] rounded-full border border-gray-200/50 bg-[#A6A6A633] px-3 py-1.5 sm:px-4 sm:py-2 mb-2 sm:mb-3 shadow-sm">
            <div className="flex -space-x-1 sm:-space-x-2">
              <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg" alt="Professional 1" />
              <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg" alt="Professional 2" />
              <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg" alt="Professional 3" />
            </div>
            <span className="text-[10px] sm:text-[12px] font-medium text-gray-800">
              Trusted by 100+ Global professionals
            </span>
          </div>

          {/* Headline */}
          <h1 
            className="font-bold text-[clamp(2.05rem,5vw,3.35rem)] leading-[1.12] mb-[clamp(0.75rem,2vw,1rem)] max-w-[910px] text-[#111827]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Explore, experiment, and equip yourself for success.
          </h1>

          {/* Subheading */}
          <p 
            className="text-[clamp(0.9rem,1.5vw,1rem)] leading-[1.6] text-[#6B7280] max-w-[700px] mb-[clamp(1.25rem,3vw,2rem)]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Explore curated learning paths across interactive questions, video tutorials, and comprehensive materials to accelerate your journey.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-[clamp(0.75rem,2vw,1rem)] mb-[clamp(1.5rem,4vw,3rem)]">
            <Link
              to="/resources/articles"
              className="inline-flex items-center justify-center h-[42px] sm:h-[44px] px-[clamp(1.2rem,3vw,1.8rem)] border border-black bg-[#0F172A] text-white font-bold text-[clamp(0.85rem,1.5vw,0.95rem)] rounded-none shadow-[4px_4px_0_#000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#000] transition-all duration-300"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Start Learning
            </Link>
            <Link
              to="/resources"
              className="inline-flex items-center justify-center h-[42px] sm:h-[44px] bg-white text-[#0F172A] font-medium text-[clamp(0.85rem,1.5vw,0.95rem)] px-[clamp(1.25rem,3vw,1.8rem)] rounded-full border border-gray-200 hover:border-gray-300 transition-all duration-300"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Browse Resource
            </Link>
          </div>

          {/* 3 Feature Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6 w-full max-w-[1160px]">
            {resourceHeroCards.map((card) => (
              <Link
                key={card.title}
                to={card.href}
                className={`block bg-white border border-[#E8ECF2] rounded-[14px] p-3.5 md:p-4 shadow-[0_8px_24px_rgba(15,23,41,0.08)] transition-transform duration-300 hover:rotate-0 hover:translate-y-0 ${card.tilt} ${card.lift}`}
              >
                <div className="rounded-[10px] bg-[#C8EFE2] p-3 md:p-3.5 overflow-hidden min-h-[180px] sm:min-h-[190px] md:min-h-[205px] flex items-center justify-center">
                  <img
                    src={card.image}
                    alt={card.title}
                    className="w-full h-auto object-cover"
                  />
                </div>
                <h3
                  className="mt-3.5 text-[clamp(1.35rem,2.1vw,2.05rem)] leading-[1.05] font-bold text-[#1D2939] text-left"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  {card.title}
                </h3>
                <p
                  className="mt-1.5 text-left text-[clamp(0.76rem,1.05vw,0.95rem)] leading-relaxed text-[#667085]"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  {card.description}
                </p>
              </Link>
            ))}
          </div>

        </div>
      </section>

      {/* Company Logos Section */}
      <CompanyLogos />

      {/* Learning Playground Section */}
      <section className="w-full py-[clamp(3rem,8vw,6rem)] px-[clamp(1rem,4vw,3rem)] bg-[#F3F1E4]">
        <div className="max-w-[1280px] mx-auto">
          
          {/* Section Header */}
          <div className="text-center mb-[clamp(2rem,5vw,3.5rem)]">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 bg-[#1e293b] text-white text-[clamp(0.7rem,1.2vw,0.85rem)] font-semibold px-[clamp(0.75rem,2vw,1rem)] py-[clamp(0.4rem,1vw,0.5rem)] rounded-full mb-[clamp(0.75rem,2vw,1.25rem)] shadow-md">
              <span>Panda Resources</span>
              <span>✨</span>
            </div>

            {/* Headline */}
            <h2 
              className="font-bold text-[clamp(1.8rem,4.5vw,2.8rem)] leading-[1.2] mb-[clamp(0.75rem,2vw,1rem)] text-[#0F1729]"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Dive into Our Learning Playground –<br className="hidden md:block" /> where curiosity meets fun!
            </h2>

            {/* Subheading */}
            <p 
              className="text-[clamp(0.9rem,1.5vw,1rem)] text-[#64748B] max-w-[750px] mx-auto"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Discover a world of fun, bite-sized lessons, tips, and resources to learn, explore, and level up your skills at your own pace!
            </p>
          </div>

          {/* Section Title */}
          <h3 
            className="text-[clamp(1.2rem,2.5vw,1.6rem)] font-bold text-[#0F1729] mb-[clamp(1.25rem,3vw,2rem)]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Big Leagues, Big Dreams – Check Out Openings at Tech Giants!
          </h3>

          {/* Company Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[clamp(1rem,2.5vw,1.5rem)] mb-[clamp(2rem,4vw,3rem)]">
            {companies.map((company, idx) => (
              <div 
                key={idx}
                className="bg-white rounded-[clamp(0.75rem,1.5vw,1rem)] p-[clamp(1rem,2vw,1.5rem)] border border-gray-100 shadow-sm hover:shadow-md transition-shadow duration-300"
              >
                {/* Company Header */}
                <div className="flex items-start justify-between mb-[clamp(0.75rem,1.5vw,1rem)]">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center p-2 border border-gray-100">
                      <img 
                        src={company.logo} 
                        alt={`${company.name} logo`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div>
                      <h4 className="font-bold text-[clamp(0.95rem,1.5vw,1.1rem)] text-[#0F1729]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        {company.name}
                      </h4>
                      <div className="flex items-center gap-1 text-[clamp(0.65rem,1vw,0.75rem)] text-[#059669]">
                        <span className="w-2 h-2 bg-[#059669] rounded-full"></span>
                        <span className="font-medium">{company.positions.reduce((sum, p) => sum + p.count, 0)} Job Openings</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-2 mb-[clamp(0.75rem,1.5vw,1rem)]">
                  {company.tags.slice(0, 4).map((tag, i) => (
                    <span 
                      key={i}
                      className="text-[clamp(0.65rem,1vw,0.75rem)] bg-gray-100 text-gray-700 px-2 py-1 rounded"
                      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                {/* Badge */}
                <div className={`inline-flex items-center ${company.badgeColor} text-[clamp(0.7rem,1vw,0.8rem)] font-medium px-3 py-1.5 rounded-full mb-[clamp(0.75rem,1.5vw,1rem)]`}>
                  <span className="w-1.5 h-1.5 bg-current rounded-full mr-2"></span>
                  {company.badge}
                </div>

                {/* Open Positions */}
                <div className="space-y-2">
                  {company.positions.map((position, i) => (
                    <div key={i} className="flex items-center justify-between text-[clamp(0.75rem,1.2vw,0.85rem)]">
                      <span className="text-[#475569]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        • {position.role} ({position.count})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* View All Button */}
          <div className="text-center">
            <Link
              to="/resources/rankings"
              className="inline-flex items-center justify-center bg-[#0F172A] text-white font-medium text-[clamp(0.85rem,1.5vw,0.95rem)] px-[clamp(1.5rem,3vw,2rem)] py-[clamp(0.6rem,1.5vw,0.75rem)] rounded-full hover:bg-black transition-all duration-300 shadow-md"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              View All Top Companies
            </Link>
          </div>

        </div>
      </section>

      {/* Questions Section */}
      <section className="w-full py-[clamp(3rem,8vw,6rem)] px-[clamp(1rem,4vw,3rem)] bg-[#F3F1E4]">
        <div className="max-w-[1280px] mx-auto">
          
          {/* Section Title with Arrow Navigation */}
          <div className="flex items-center justify-between mb-[clamp(1.5rem,3vw,2.5rem)]">
            <h3 
              className="text-[clamp(1.2rem,2.5vw,1.6rem)] font-bold text-[#0F1729]"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Fresh Articles and Interview Prep Reads
            </h3>
            <div className="flex gap-2">
              <button className="w-10 h-10 bg-[#0F172A] text-white rounded-lg flex items-center justify-center hover:bg-black transition-colors">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button className="w-10 h-10 bg-[#0F172A] text-white rounded-lg flex items-center justify-center hover:bg-black transition-colors">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>

          {/* Question Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[clamp(1rem,2.5vw,1.5rem)] mb-[clamp(2rem,4vw,3rem)]">
            {questionCardsToShow.map((card, idx) => (
              <Link
                key={`${card.title}-${idx}`}
                to={card.href || '/resources/articles'}
                className="block bg-[#059669] rounded-[clamp(0.75rem,1.5vw,1rem)] p-[clamp(1.25rem,2.5vw,1.75rem)] text-white hover:bg-[#047857] transition-colors duration-300 cursor-pointer"
              >
                {/* Title */}
                <h4 
                  className="font-bold text-[clamp(1.1rem,2vw,1.3rem)] leading-[1.3] mb-[clamp(0.75rem,1.5vw,1rem)]"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  {card.title}
                </h4>

                {/* Description */}
                <p 
                  className="text-[clamp(0.8rem,1.3vw,0.9rem)] leading-[1.5] mb-[clamp(1rem,2vw,1.5rem)] opacity-90"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  {card.description}
                </p>

                {/* Badge */}
                <div className="inline-flex items-center bg-white/20 backdrop-blur-sm text-white text-[clamp(0.7rem,1vw,0.8rem)] font-medium px-3 py-1.5 rounded-full mb-[clamp(0.75rem,1.5vw,1rem)]">
                  <span className="mr-2">📖</span>
                  {card.badge}
                </div>

                {/* Meta Info */}
                <div className="flex flex-wrap gap-3 text-[clamp(0.7rem,1vw,0.8rem)] opacity-90">
                  <span className="inline-flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    {card.date}
                  </span>
                  {card.reads && (
                    <span className="inline-flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {card.reads}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 bg-white/20 px-2 py-0.5 rounded">
                    {card.questions}
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {/* View All Button */}
          <div className="text-center">
            <Link
              to="/resources/articles"
              className="inline-flex items-center justify-center bg-[#0F172A] text-white font-medium text-[clamp(0.85rem,1.5vw,0.95rem)] px-[clamp(1.5rem,3vw,2rem)] py-[clamp(0.6rem,1.5vw,0.75rem)] rounded-full hover:bg-black transition-all duration-300 shadow-md"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              View All Questions
            </Link>
          </div>

        </div>
      </section>

      {/* Stats Section */}
      <section className="w-full py-[clamp(1.5rem,4vw,3rem)] px-[clamp(1rem,4vw,3rem)] bg-[#F3F1E4]">
        <div className="max-w-[1280px] mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-[clamp(2rem,4vw,3rem)]">
            {stats.map((stat, idx) => (
              <div key={idx} className="flex flex-col items-center text-center">
                {/* Icon */}
                <div className="mb-[clamp(0.75rem,2vw,1.25rem)]">
                  {stat.icon}
                </div>

                {/* Value */}
                <div 
                  className="font-bold text-[clamp(2rem,4vw,2.8rem)] text-[#0F1729] mb-[clamp(0.25rem,0.5vw,0.5rem)]"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  {stat.value}
                </div>

                {/* Label */}
                <div 
                  className="text-[clamp(0.85rem,1.3vw,1rem)] text-[#000000] font-medium"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Success Stories Section */}
      <SuccessStories />

      <FaqSection
        description="Check out how our resources can accelerate your learning and career growth."
        faqs={resourcesFaqs}
      />

      <Footer />
    </div>
  );
};

export default ResourcesPage;