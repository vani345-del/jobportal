import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import {
  BriefcaseBusiness,
  DollarSign,
  FileText,
  MessageSquareMore,
  Sparkles,
  Star,
} from 'lucide-react';
import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import CompanyLogos from '../../../components/homepage/CompanyLogos';
import FaqSection from '../../../components/homepage/FaqSection';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';

const HERO_IMAGE_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776256049/Frame_2249_cqrine.png';
const MORTARBOARD_IMAGE_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776257875/mortarboard_1_rltcrr.png';
const PLANNING_ICON_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776257871/artificial-intelligence_2593188_1_urv42w.png';
const CONSULTANT_ICON_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776257867/strategy_1_ydvoni.png';
const DISCUSSION_ICON_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776257866/discussion_1_jikxpz.png';

const CONSULTATION_INTENT_KEY = 'cp_consultation_landing_intent';
const POST_AUTH_REDIRECT_KEY = 'cp_post_auth_redirect';

interface ConsultationCategory {
  category?: string;
}

interface ConsultationService {
  id: number;
  service: string;
  description?: string;
  icon?: string | null;
  status?: boolean;
  default_price?: number;
  default_duration_minutes?: number;
  category?: ConsultationCategory;
}

interface ConsultantServiceSummary {
  category?: string;
  service?: string;
  pricing?: number;
}

interface ConsultantSummary {
  id: number;
  first_name?: string;
  last_name?: string;
  avatar?: string;
  current_position?: string;
  rating?: number;
  feedback?: Array<unknown>;
  services?: ConsultantServiceSummary[];
}

interface PendingConsultationIntent {
  type: 'service' | 'consultant';
  id: number;
  label: string;
  path: string;
}

const fallbackServiceCards: ConsultationService[] = [
  {
    id: 0,
    service: 'Salary Negotiation',
    description:
      'Learn the art of closing. Get personalized strategies to increase your compensation package by 15-30%.',
    category: { category: 'Financial' },
  },
  {
    id: 0,
    service: 'Mock Interview',
    description:
      'Practice with real consultant feedback and sharpen your communication, confidence, and structure.',
    category: { category: 'Career' },
  },
  {
    id: 0,
    service: 'Resume Optimization',
    description:
      'Professional rewriting of your CV to beat applicant tracking systems and stand out to top-tier hiring teams.',
    category: { category: 'Career' },
  },
  {
    id: 0,
    service: 'Career Coaching',
    description:
      'Personalized consultation to define goals, remove blockers, and create a practical action roadmap.',
    category: { category: 'Soft Skills' },
  },
];

const fallbackConsultants: ConsultantSummary[] = [
  {
    id: 0,
    first_name: 'Leonal',
    last_name: 'James',
    current_position: 'LinkedIn Expert',
    rating: 4.9,
    feedback: new Array(132),
  },
  {
    id: 0,
    first_name: 'Dexter',
    last_name: 'Matin',
    current_position: 'Interview Expert',
    rating: 4.8,
    feedback: new Array(108),
  },
  {
    id: 0,
    first_name: 'Sophie',
    last_name: 'Trent',
    current_position: 'Career Coach',
    rating: 4.8,
    feedback: new Array(95),
  },
];

function getConsultantName(consultant: ConsultantSummary): string {
  return `${consultant.first_name || ''} ${consultant.last_name || ''}`.trim() || 'Consultant';
}

function getConsultantAvatar(consultant: ConsultantSummary): string {
  const name = getConsultantName(consultant);
  return (
    consultant.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=059669&color=fff`
  );
}

function getCategoryLabel(service: ConsultationService): string {
  const category = service.category?.category?.trim();
  if (category) return category;

  const name = service.service.toLowerCase();
  if (name.includes('salary') || name.includes('compensation')) return 'Financial';
  if (name.includes('resume') || name.includes('interview')) return 'Career';
  return 'Soft Skills';
}

function getServicePrice(service: ConsultationService): number {
  return Number(service.default_price || 0);
}

function getServiceIcon(service: ConsultationService): ReactNode {
  const iconSource = String(service.icon || '').trim();

  if (/^https?:\/\//i.test(iconSource)) {
    return <img src={iconSource} alt={`${service.service} icon`} className="w-4.5 h-4.5 object-contain" />;
  }

  if (iconSource) {
    return <span className="text-xs font-bold leading-none">{iconSource}</span>;
  }

  const label = service.service.toLowerCase();
  if (label.includes('salary')) return <DollarSign size={15} />;
  if (label.includes('resume')) return <FileText size={15} />;
  if (label.includes('interview') || label.includes('coaching')) return <MessageSquareMore size={15} />;
  return <BriefcaseBusiness size={15} />;
}

const consultationFaqs = [
  {
    question: 'What kind of consultation services do you offer?',
    answer:
      'We offer personalized sessions for career guidance, resume review, mock interviews, salary strategy, and long-term growth planning.',
  },
  {
    question: 'How long is each consultation session?',
    answer:
      'Most sessions run 45 to 60 minutes. Duration can vary by service package and consultant style.',
  },
  {
    question: 'Can I choose a consultant based on rating and expertise?',
    answer:
      'Yes. You can explore top-rated consultants and open each profile to review role, experience focus, and service fit.',
  },
  {
    question: 'What happens if I click a profile or service without an account?',
    answer:
      'You will be prompted to sign in or register first. After authentication, we take you directly to the selected consultant or service.',
  },
  {
    question: 'Are consultation services available globally?',
    answer:
      'Yes. Sessions are delivered online and scheduled across time zones based on consultant availability.',
  },
  {
    question: 'Can I book recurring mentorship sessions?',
    answer:
      'Absolutely. You can schedule repeated sessions with the same consultant to work on long-term goals and measurable progress.',
  },
];

const ConsultationLandingPage = () => {
  const navigate = useNavigate();
  const { isSignedIn } = useAuth();

  const [services, setServices] = useState<ConsultationService[]>([]);
  const [consultants, setConsultants] = useState<ConsultantSummary[]>([]);
  const [popularServiceIds, setPopularServiceIds] = useState<number[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState('');

  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [pendingIntent, setPendingIntent] = useState<PendingConsultationIntent | null>(null);

  useEffect(() => {
    const rawIntent = localStorage.getItem(CONSULTATION_INTENT_KEY);

    if (!isSignedIn || !rawIntent) {
      return;
    }

    try {
      const intent = JSON.parse(rawIntent) as PendingConsultationIntent;
      localStorage.removeItem(CONSULTATION_INTENT_KEY);
      localStorage.removeItem(POST_AUTH_REDIRECT_KEY);

      if (intent?.path) {
        navigate(intent.path, { replace: true });
      }
    } catch {
      localStorage.removeItem(CONSULTATION_INTENT_KEY);
      localStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    }
  }, [isSignedIn, navigate]);

  useEffect(() => {
    let isMounted = true;

    const fetchLandingData = async () => {
      setLoadingData(true);
      setDataError('');

      try {
        const [servicesResponse, popularServicesResponse, consultantsResponse] = await Promise.all([
          axios.get(getApiUrl(API_ENDPOINTS.consultations.masterServices)),
          axios.get(getApiUrl(API_ENDPOINTS.consultations.popularServices)),
          axios.get(getApiUrl(API_ENDPOINTS.consultations.consultants), {
            params: { sort: 'Highest Rated', page: 1, limit: 6 },
          }),
        ]);

        if (!isMounted) return;

        const servicesRows = Array.isArray(servicesResponse.data)
          ? (servicesResponse.data as ConsultationService[])
          : [];

        const popularIds = Array.isArray(popularServicesResponse.data)
          ? popularServicesResponse.data
              .map((service: { id?: number }) => Number(service.id))
              .filter((id: number) => Number.isFinite(id))
          : [];

        const consultantRows = Array.isArray(consultantsResponse.data?.data)
          ? (consultantsResponse.data.data as ConsultantSummary[])
          : Array.isArray(consultantsResponse.data)
            ? (consultantsResponse.data as ConsultantSummary[])
            : [];

        setServices(servicesRows);
        setPopularServiceIds(popularIds);
        setConsultants(consultantRows);
      } catch (error) {
        if (!isMounted) return;
        setDataError('Could not load live consultation data. Showing fallback content.');
      } finally {
        if (isMounted) {
          setLoadingData(false);
        }
      }
    };

    fetchLandingData();

    return () => {
      isMounted = false;
    };
  }, []);

  const rankedConsultants = useMemo(() => {
    const source = consultants.length > 0 ? consultants : fallbackConsultants;

    return [...source].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
  }, [consultants]);

  const spotlightConsultants = useMemo(() => rankedConsultants.slice(0, 3), [rankedConsultants]);

  const heroAvatars = useMemo(() => rankedConsultants.slice(0, 2), [rankedConsultants]);

  const topServiceCards = useMemo(() => {
    if (services.length === 0) {
      return fallbackServiceCards;
    }

    const activeServices = services.filter((service) => service.status !== false);

    const sorted = [...activeServices].sort((left, right) => {
      const leftPopular = popularServiceIds.includes(Number(left.id));
      const rightPopular = popularServiceIds.includes(Number(right.id));

      if (leftPopular !== rightPopular) {
        return leftPopular ? -1 : 1;
      }

      return getServicePrice(right) - getServicePrice(left);
    });

    return sorted.slice(0, 4);
  }, [services, popularServiceIds]);

  const handleProtectedNavigation = (intent: PendingConsultationIntent) => {
    if (isSignedIn) {
      navigate(intent.path);
      return;
    }

    setPendingIntent(intent);
    setAuthPromptOpen(true);
  };

  const continueToAuth = (mode: 'login' | 'register') => {
    if (!pendingIntent) {
      return;
    }

    localStorage.setItem(CONSULTATION_INTENT_KEY, JSON.stringify(pendingIntent));
    localStorage.setItem(POST_AUTH_REDIRECT_KEY, '/consultation-landing');

    const redirectQuery = encodeURIComponent('/consultation-landing');
    setAuthPromptOpen(false);
    navigate(`/${mode}?redirect=${redirectQuery}`);
  };

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#000000] selection:bg-gray-800 selection:text-white overflow-x-hidden flex flex-col">
      <Navbar />

      <section className="relative w-full pt-2 sm:pt-4 md:pt-6 pb-0">
        <div className="max-w-[1400px] w-full px-4 sm:px-6 lg:px-8 mx-auto flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-[6px] sm:gap-[10px] rounded-full border border-gray-200/50 bg-[#A6A6A633] px-3 py-1.5 sm:px-4 sm:py-2 mb-2 sm:mb-3 shadow-sm">
            <div className="flex -space-x-1 sm:-space-x-2">
              <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg" alt="Professional 1" />
              <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg" alt="Professional 2" />
              <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg" alt="Professional 3" />
            </div>
            <span className="text-[10px] sm:text-[12px] font-medium text-gray-800">
              Trusted by 100+ Global Professionals
            </span>
          </div>

          <h1
            className="font-bold text-[28px] sm:text-[36px] lg:text-[46px] xl:text-[54px] leading-[1.1] tracking-normal mb-2 max-w-[860px] text-[#0F1729]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Unlock Your Potential with One-on-One Guidance
          </h1>

          <p
            className="font-medium text-[12px] sm:text-[13px] lg:text-[14px] leading-[1.5] text-[#4B5563] max-w-[620px] mb-3 sm:mb-5"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Get personalized guidance from experts to grow faster, gain clarity, and achieve your goals.
          </p>

          <div className="relative w-full mx-auto flex justify-center mt-1 sm:mt-2 lg:mt-3">
            <img
              src={HERO_IMAGE_URL}
              alt="One-on-one consultation overview"
              className="w-auto max-w-[88%] sm:max-w-[84%] lg:max-w-[78%] h-auto max-h-[220px] sm:max-h-[290px] md:max-h-[350px] lg:max-h-[410px] object-contain object-center"
            />
          </div>
        </div>
      </section>

      <CompanyLogos />

      <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 py-8 md:py-10 lg:py-12">
        <div className="max-w-[1240px] mx-auto">
          <h2
            className="text-[clamp(1.7rem,3vw,2.6rem)] font-bold text-[#2B2B2B] mb-5"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Top highlight Service Picks
          </h2>

          {dataError ? (
            <p className="mb-4 text-xs md:text-sm text-amber-700 bg-amber-100 border border-amber-200 rounded-lg px-3 py-2 inline-block">
              {dataError}
            </p>
          ) : null}

          {loadingData ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="h-[195px] rounded-xl border border-gray-200 bg-white/70 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {topServiceCards.map((service, index) => {
                const categoryLabel = getCategoryLabel(service);

                return (
                  <article
                    key={`${service.id}-${index}`}
                    className="rounded-xl border border-[#E5E7EB] bg-white p-3.5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div className="w-7 h-7 rounded-md bg-[#E8FBF4] text-[#00A37A] flex items-center justify-center">
                        {getServiceIcon(service)}
                      </div>
                      <span className="inline-flex rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide bg-[#EEF2F7] text-[#6B7280]">
                        {categoryLabel}
                      </span>
                    </div>

                    <h3 className="text-[29px] font-semibold text-[#1F2937] leading-[1.05] mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 'clamp(1.2rem,1.6vw,1.55rem)' }}>
                      {service.service}
                    </h3>
                    <p className="text-[12px] text-[#6B7280] leading-relaxed min-h-[48px] line-clamp-3">
                      {service.description || 'Personalized consultation strategy to accelerate your growth.'}
                    </p>

                    <button
                      onClick={() =>
                        handleProtectedNavigation({
                          type: 'service',
                          id: Number(service.id),
                          label: service.service,
                          path: Number(service.id) > 0 ? `/consultation/service/${service.id}` : '/consultation/services',
                        })
                      }
                      className="mt-3 w-full rounded-md bg-[#0E9F75] hover:bg-[#0B8A65] text-white text-[11px] font-bold py-2 transition-colors"
                    >
                      View Details
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 py-3 md:py-5 lg:py-7">
        <div className="max-w-[1240px] mx-auto">
          <h2
            className="font-bold text-[clamp(1.7rem,3.2vw,2.55rem)] leading-[1.2] text-[#1F2937]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Expert <span className="text-[#059669]">Consultator</span> Spotlight in the Week
          </h2>
          <p className="text-[#6B7280] text-sm md:text-base mt-2 mb-5">
            Meet the mentors who are shaping future engineers with their guidance.
          </p>

          {loadingData ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-[260px] rounded-2xl border border-gray-200 bg-white/70 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {spotlightConsultants.map((consultant, index) => {
                const consultantName = getConsultantName(consultant);
                const priceOptions = (consultant.services || [])
                  .map((service) => Number(service.pricing || 0))
                  .filter((price) => price > 0);
                const lowestPrice = priceOptions.length > 0 ? Math.min(...priceOptions) : 0;

                const tags = Array.from(
                  new Set(
                    (consultant.services || [])
                      .map((service) => service.category || service.service)
                      .filter(Boolean),
                  ),
                ).slice(0, 3) as string[];

                return (
                  <article
                    key={`${consultant.id}-${index}`}
                    className="bg-white rounded-2xl p-5 border border-[#E5E7EB] shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start gap-3 mb-3">
                      <img
                        src={getConsultantAvatar(consultant)}
                        alt={consultantName}
                        className="w-14 h-14 rounded-xl object-cover border border-gray-100"
                      />
                      <div>
                        <h3 className="font-bold text-[#1F2937] text-lg leading-tight">{consultantName}</h3>
                        <p className="text-xs text-gray-500 mt-1">{consultant.current_position || 'Career Consultant'}</p>
                        <p className="text-[11px] text-amber-600 mt-1.5 flex items-center gap-1 font-semibold">
                          <Star size={12} fill="currentColor" />
                          {Number(consultant.rating || 0).toFixed(1)}
                          <span className="text-gray-400">({consultant.feedback?.length || 0} reviews)</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-4">
                      {(tags.length > 0 ? tags : ['Career Strategy']).map((tag, index) => (
                        <span key={`${consultant.id}-tag-${index}`} className="inline-flex rounded-full bg-[#F3F4F6] text-[#059669] text-[10px] font-bold px-2 py-1">
                          {tag}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-end justify-between pt-3 border-t border-gray-100">
                      <div>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Starts from</p>
                        <p className="text-lg font-bold text-[#1F2937]">
                          ${lowestPrice > 0 ? lowestPrice.toFixed(0) : '85'}
                          <span className="text-xs text-gray-500 font-medium"> / hr</span>
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          handleProtectedNavigation({
                            type: 'consultant',
                            id: Number(consultant.id),
                            label: consultantName,
                            path: Number(consultant.id) > 0 ? `/consultation/profile/${consultant.id}` : '/consultation',
                          })
                        }
                        className="bg-[#0E9F75] hover:bg-[#0B8A65] text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-colors"
                      >
                        View Profile
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="w-full bg-[#F3F1E4] py-8 md:py-10 lg:py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1240px] mx-auto text-center">
          <div className="inline-flex items-center justify-center bg-[#0F172A] text-white text-xs md:text-sm font-medium rounded-full px-4 py-2 mb-4">
            Why choose Career Panda consultation
          </div>

          <h2
            className="font-bold text-[#1F2937] text-[clamp(1.8rem,4vw,3.15rem)] leading-[1.15] max-w-[900px] mx-auto"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Consultation That Builds clear
            <br className="hidden md:block" />
            Future-Ready Students
          </h2>

          <p className="text-[#6B7280] text-sm md:text-base leading-relaxed max-w-[760px] mt-3 mx-auto">
            Get tailored consultation, curated resources, and career guidance designed specifically for your career discipline helping you build the right skills, gain clarity.
          </p>

          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3.5 md:gap-4 mt-6 text-left">
            <article className="relative overflow-hidden rounded-[18px] p-5 md:p-6 min-h-[180px] shadow-sm" style={{ background: 'linear-gradient(90deg, #0E9F75 0%, #18B387 58%, #E7F5EF 100%)' }}>
              <div className="max-w-[62%]">
                <h3 className="font-bold text-white text-[clamp(1.5rem,2.6vw,2.2rem)] leading-[1.05] mb-3">
                  Ambitious
                  <br />
                  Consultator for
                  <br />
                  ambitious you..
                </h3>
                <p className="text-white/90 text-[13px] leading-relaxed">
                  Your goals, your pace, your guidance. Chat with expert mentors, gain real insights, and move forward with confidence all in a friendly, stress-free way.
                </p>
              </div>

              <div className="absolute right-4 top-6 w-[170px] space-y-3 hidden sm:block">
                {heroAvatars.map((mentor, index) => (
                  <div key={`${mentor.id}-${index}`} className="rounded-xl bg-white/95 p-2.5 shadow-sm border border-white/70 flex items-center gap-2.5">
                    <img src={getConsultantAvatar(mentor)} alt={getConsultantName(mentor)} className="w-8 h-8 rounded-full object-cover" />
                    <div>
                      <p className="text-sm font-bold text-[#1F2937] leading-tight">{getConsultantName(mentor)}</p>
                      <p className="text-[10px] text-[#64748B] mt-0.5">{mentor.current_position || 'Consultation Expert'}</p>
                    </div>
                  </div>
                ))}
              </div>
            </article>

            <article className="relative overflow-hidden rounded-[18px] p-5 md:p-6 min-h-[180px] bg-[#F8FAFC] border border-[#DCE3EA] shadow-sm">
              <div className="max-w-[66%]">
                <h3 className="font-bold text-[#059669] text-[clamp(1.45rem,2.3vw,2.15rem)] leading-[1.08] mb-2">
                  Affordable cost,
                  <br />
                  high learning value
                </h3>
                <p className="text-[#4B5563] text-[14px] leading-relaxed">
                  Access expert guidance at an affordable cost while gaining real value. You make smarter career decisions.
                </p>
              </div>

              <img
                src={MORTARBOARD_IMAGE_URL}
                alt="Learning icon"
                className="absolute right-6 bottom-4 w-[120px] h-auto object-contain"
              />
            </article>

            <article className="relative overflow-hidden rounded-[18px] p-5 md:p-6 min-h-[180px] bg-[#F8FAFC] border border-[#DCE3EA] shadow-sm">
              <h3 className="font-bold text-[#059669] text-[clamp(1.45rem,2.3vw,2.15rem)] leading-[1.08] mb-3">
                Providing perfect
                <br />
                hassle-free Path
              </h3>
              <p className="text-[#4B5563] text-[14px] leading-relaxed max-w-full md:max-w-[56%]">
                Work on live projects with Core Engineering Concepts or mentors guiding you to build an industry-ready portfolio.
              </p>

              <div className="mt-4 md:mt-0 md:absolute md:right-4 md:bottom-4 w-full md:w-[42%] space-y-1.5 md:space-y-2">
                <div className="rounded-lg bg-white border border-[#E2E8F0] px-2.5 py-1.5 md:px-3 md:py-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] md:text-[13px] font-semibold text-[#334155]">Skills</span>
                  <img src={DISCUSSION_ICON_URL} alt="Skills icon" className="w-4 h-4 md:w-5 md:h-5 object-contain" />
                </div>
                <div className="rounded-lg bg-white border border-[#E2E8F0] px-2.5 py-1.5 md:px-3 md:py-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] md:text-[13px] font-semibold text-[#334155]">Planning</span>
                  <img src={PLANNING_ICON_URL} alt="Planning icon" className="w-4 h-4 md:w-5 md:h-5 object-contain" />
                </div>
                <div className="rounded-lg bg-white border border-[#E2E8F0] px-2.5 py-1.5 md:px-3 md:py-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] md:text-[13px] font-semibold text-[#334155]">Consultation</span>
                  <img src={CONSULTANT_ICON_URL} alt="Consultation icon" className="w-4 h-4 md:w-5 md:h-5 object-contain" />
                </div>
              </div>
            </article>

            <article className="relative overflow-hidden rounded-[18px] p-5 md:p-6 min-h-[180px] shadow-sm" style={{ background: 'linear-gradient(90deg, #0E9F75 0%, #18B387 58%, #E7F5EF 100%)' }}>
              <div className="max-w-[63%]">
                <h3 className="font-bold text-white text-[clamp(1.45rem,2.3vw,2.1rem)] leading-[1.08] mb-2">
                  Helping you
                  <br />
                  improve your
                  <br />
                  mentorship
                </h3>
                <p className="text-white/90 text-[13px] leading-relaxed">
                  Let connect with consultant, what are you confused area.
                </p>
              </div>

              <div className="absolute right-0 bottom-0 flex">
                <div className="w-20 h-20 bg-[#0E9F75] border-l border-white/20 flex flex-col items-center justify-center text-white text-[9px] font-semibold text-center px-1">
                  <MessageSquareMore size={17} className="mb-1" />
                  LinkedIn
                  <br />
                  Optimization
                </div>
                <div className="w-20 h-20 bg-[#0C8A66] border-l border-white/20 flex flex-col items-center justify-center text-white text-[9px] font-semibold text-center px-1">
                  <DollarSign size={17} className="mb-1" />
                  Salary
                  <br />
                  Negotiation
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <FaqSection
        description="Check out how our tailored consultation services can help you succeed in your career."
        faqs={consultationFaqs}
      />

      {authPromptOpen && pendingIntent && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] p-4 flex items-center justify-center" onClick={() => setAuthPromptOpen(false)}>
          <div
            className="w-full max-w-[460px] rounded-2xl bg-white shadow-2xl border border-gray-100 p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="w-10 h-10 rounded-full bg-[#E8FBF4] text-[#0E9F75] flex items-center justify-center mb-3">
              <Sparkles size={18} />
            </div>
            <h3 className="text-[24px] leading-tight font-bold text-[#111827]">Continue to unlock this consultation feature</h3>
            <p className="text-sm text-[#64748B] mt-2 leading-relaxed">
              You selected {pendingIntent.label}. Please sign in or create an account first. We will open your selected item right after authentication.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                onClick={() => continueToAuth('login')}
                className="rounded-xl bg-[#0F1729] text-white text-sm font-semibold py-3 hover:bg-black transition-colors"
              >
                Login
              </button>
              <button
                onClick={() => continueToAuth('register')}
                className="rounded-xl border border-[#D0D5DD] text-[#1F2937] text-sm font-semibold py-3 hover:bg-gray-50 transition-colors"
              >
                Register
              </button>
            </div>

            <button
              onClick={() => setAuthPromptOpen(false)}
              className="mt-3 w-full text-xs font-medium text-[#64748B] hover:text-[#1F2937]"
            >
              Maybe later
            </button>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default ConsultationLandingPage;