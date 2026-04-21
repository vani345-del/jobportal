import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import Navbar from '../../../components/layout/Navbar';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import Footer from '../../../components/layout/Footer';
import CompanyLogos from '../../../components/homepage/CompanyLogos';
import smallGrass from '../../../assets/homepage/smallgraces.png';
import {
  fetchMyEventRegistrations,
  fetchPublicEventCategories,
  fetchPublicEvents,
} from '../../../services/eventsApi';
import { formatEventDateLabel } from '../../events/utils';
import type {
  AdminEventCategory,
  MyEventRegistrationItem,
  PublicEvent,
} from '../../../types/event';

type EventsLandingPageMode = 'discover' | 'my';

const eventFaqs = [
  {
    question: 'How do I register for a CareerPanda event?',
    answer:
      'Choose any event card and select Book Ticket. You can reserve your seat in under a minute, and your confirmation is shared instantly by email.',
  },
  {
    question: 'Are these events online, in-person, or hybrid?',
    answer:
      'Most events are available online with select premium workshops in hybrid format. Each listing clearly shows the event mode and schedule before checkout.',
  },
  {
    question: 'Can students and early-career professionals attend?',
    answer:
      'Yes. Our sessions are designed for students, job seekers, and professionals at every stage. Event pages include expected experience level for easier selection.',
  },
  {
    question: 'Will I get recordings and resource material after the event?',
    answer:
      'For eligible sessions, attendees receive recording links, slide decks, and curated reading resources within 24 hours after the event concludes.',
  },
  {
    question: 'What happens if I miss an event after booking?',
    answer:
      'Depending on the event policy, you can reschedule to a future cohort or access the on-demand recording. Policy details are shared on each event page.',
  },
  {
    question: 'How can I apply to become a speaker or mentor?',
    answer:
      'You can apply through our speaker interest form from the resources section. Our team reviews domain expertise, speaking profile, and topic relevance.',
  },
];

const cardImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776229566/Frame_4577_1_2_lmcya4.png';
const heroImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776228868/Frame_4564_zwb1ek.png';
const workshopLeftImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776228858/Container_r7x1tw.png';
const workshopRightImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776228873/Featured_Event_Section_soy5eb.png';
const newsletterImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776228855/digital-marketing_1_ch5zxh.png';
const faqPanda =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1770113182/faqpanda1_aypehh.png';

export default function EventsLandingPage({ mode = 'discover' }: { mode?: EventsLandingPageMode }) {
  const { isSignedIn, getToken } = useAuth();
  const isMyView = mode === 'my';

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [myPageTab, setMyPageTab] = useState<'all' | 'my'>('all');
  const [publicEvents, setPublicEvents] = useState<PublicEvent[]>([]);
  const [myEvents, setMyEvents] = useState<MyEventRegistrationItem[]>([]);
  const [eventCategories, setEventCategories] = useState<AdminEventCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [loadingPublicEvents, setLoadingPublicEvents] = useState(false);
  const [loadingMyEvents, setLoadingMyEvents] = useState(false);
  const [loadingEventCategories, setLoadingEventCategories] = useState(false);

  const stripHtml = (value: string) =>
    String(value || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  useEffect(() => {
    let mounted = true;

    const loadDiscoverEvents = async () => {
      setLoadingPublicEvents(true);
      try {
        const response = await fetchPublicEvents({
          page: 1,
          limit: 6,
          category_id: selectedCategoryId ?? undefined,
        });
        if (mounted) {
          setPublicEvents(response.data || []);
        }
      } catch {
        if (mounted) {
          setPublicEvents([]);
        }
      } finally {
        if (mounted) {
          setLoadingPublicEvents(false);
        }
      }
    };

    void loadDiscoverEvents();

    return () => {
      mounted = false;
    };
  }, [selectedCategoryId]);

  useEffect(() => {
    let mounted = true;

    const loadEventCategories = async () => {
      setLoadingEventCategories(true);
      try {
        const categories = await fetchPublicEventCategories();
        if (mounted) {
          const eventOnlyCategories = (categories || []).filter((category) => {
            const categoryType = String(category.category_type || '').trim().toLowerCase();

            if (!categoryType) {
              return true;
            }

            return categoryType === 'events' || categoryType === 'event';
          });

          setEventCategories(eventOnlyCategories);
        }
      } catch {
        if (mounted) {
          setEventCategories([]);
        }
      } finally {
        if (mounted) {
          setLoadingEventCategories(false);
        }
      }
    };

    if (!isMyView) {
      void loadEventCategories();
    }

    return () => {
      mounted = false;
    };
  }, [isMyView]);

  useEffect(() => {
    let mounted = true;

    const loadRegisteredEvents = async () => {
      if (!isSignedIn) {
        setMyEvents([]);
        return;
      }

      setLoadingMyEvents(true);
      try {
        const token = await getToken();
        if (!token) {
          throw new Error('Missing token');
        }

        const response = await fetchMyEventRegistrations(token);
        if (mounted) {
          setMyEvents(response.data || []);
        }
      } catch {
        if (mounted) {
          setMyEvents([]);
        }
      } finally {
        if (mounted) {
          setLoadingMyEvents(false);
        }
      }
    };

    if (isMyView) {
      void loadRegisteredEvents();
    }

    return () => {
      mounted = false;
    };
  }, [getToken, isMyView, isSignedIn]);

  const activeSource = useMemo(() => {
    if (!isMyView) {
      return publicEvents;
    }

    return myPageTab === 'my' ? myEvents : publicEvents;
  }, [isMyView, myEvents, myPageTab, publicEvents]);

  const dynamicCards = useMemo(() => {
    return activeSource.map((event) => ({
      id: event.id,
      date: formatEventDateLabel(event.start_date, event.start_time),
      duration: `${Number(event.duration_min || 60)} Minutes`,
      title: event.event_name,
      image: event.cover_image || cardImage,
      description:
        stripHtml(event.event_description || '') ||
        'Join this session to explore actionable insights from industry experts.',
      interestedCount: `${Number(event.total_registered || 0)}+ interested`,
      canJoin: Boolean((event as MyEventRegistrationItem).can_join),
      meetingLink: (event as MyEventRegistrationItem).meeting_link || null,
    }));
  }, [activeSource]);

  const featuredEvent = useMemo(() => {
    if (publicEvents.length === 0) {
      return null;
    }

    const toStartTimestamp = (event: PublicEvent) =>
      Date.parse(`${String(event.start_date || '').slice(0, 10)}T${String(event.start_time || '00:00:00').slice(0, 8)}Z`);

    return [...publicEvents].sort((left, right) => toStartTimestamp(right) - toStartTimestamp(left))[0] || null;
  }, [publicEvents]);

  const featuredEventDescription =
    featuredEvent && stripHtml(featuredEvent.event_description || '')
      ? stripHtml(featuredEvent.event_description || '')
      : 'Join our exclusive executive deep-dive into how AI is reshaping the interface landscape. Led by industry veterans from Silicon Valley.';

  const loadingEvents = isMyView
    ? myPageTab === 'my'
      ? loadingMyEvents
      : loadingPublicEvents
    : loadingPublicEvents;

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      {isMyView ? <DashboardNavbar /> : <Navbar />}

      <main>
        <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-7 sm:pt-10 md:pt-14 pb-0">
          <div className="mx-auto max-w-[1280px] text-center">
            <div className="inline-flex items-center rounded-full bg-[#E4E4DC] px-4 py-2 text-[11px] sm:text-xs font-medium text-[#344054]">
              Career Events
            </div>

            <h1 className="mt-5 text-[clamp(2.1rem,5.4vw,4.05rem)] leading-[1.06] font-bold tracking-[-0.02em] max-w-[920px] mx-auto">
              Discover Career Events That Shape Your Future
            </h1>

            <p className="mt-5 text-[clamp(0.92rem,1.8vw,1.08rem)] leading-relaxed text-[#64748B] max-w-[780px] mx-auto">
              Join our career events to connect with industry experts, recruiters, and professionals from leading companies.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <a
                href="#events-grid"
                className="inline-flex h-[46px] items-center justify-center border border-[#111827] bg-white px-8 text-[0.95rem] font-semibold text-[#111827] shadow-[4px_4px_0_#111827] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#111827]"
              >
                Explore Now
              </a>
              <a
                href="#featured-workshop"
                className="inline-flex h-[46px] items-center justify-center rounded-full bg-[#F8FAFC] px-8 text-[0.95rem] font-medium text-[#4B5563] ring-1 ring-[#E5E7EB] transition-colors hover:bg-white"
              >
                Learn More
              </a>
            </div>
          </div>

          <div className="mx-auto mt-9 max-w-[1180px] overflow-hidden border border-[#D8DBE2]">
            <img
              src={heroImage}
              alt="Career event hero"
              className="w-full h-[220px] sm:h-[280px] md:h-[340px] lg:h-[380px] object-cover"
              loading="eager"
            />
          </div>
        </section>

        <CompanyLogos />

        <section id="events-grid" className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 py-12 md:py-16 lg:py-20">
          <div className="mx-auto max-w-[1280px]">
            <h2 className="text-[clamp(1.95rem,3.6vw,3.35rem)] leading-[1.05] font-bold tracking-[-0.02em] max-w-[740px]">
              {isMyView
                ? 'Your registered events in one clean view.'
                : 'Curated insights for the next generation of leadership.'}
            </h2>

            {isMyView && (
              <div className="mt-6 inline-flex items-center rounded-full border border-[#D0D5DD] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setMyPageTab('all')}
                  className={`rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                    myPageTab === 'all'
                      ? 'bg-[#111827] text-white'
                      : 'text-[#344054] hover:bg-[#F9FAFB]'
                  }`}
                >
                  All Events
                </button>
                <button
                  type="button"
                  onClick={() => setMyPageTab('my')}
                  className={`rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                    myPageTab === 'my'
                      ? 'bg-[#111827] text-white'
                      : 'text-[#344054] hover:bg-[#F9FAFB]'
                  }`}
                >
                  My Events
                </button>
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-2.5 md:gap-3">
              <span className="text-[10px] sm:text-[11px] tracking-[0.18em] text-[#64748B] uppercase font-semibold">
                Explore:
              </span>
              {!isMyView && (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId(null)}
                    className={`rounded-full px-3.5 py-1.5 text-xs sm:text-[13px] font-medium transition-colors ${
                      selectedCategoryId === null
                        ? 'bg-[#16A34A] text-white'
                        : 'bg-[#DBF6D8] text-[#135D3A] hover:bg-[#C8F0C5]'
                    }`}
                  >
                    All Events
                  </button>
                  {loadingEventCategories ? (
                    <span className="text-xs text-[#64748B]">Loading categories...</span>
                  ) : (
                    eventCategories.map((category) => {
                      const categoryId = Number(category.id);
                      const isSelected = selectedCategoryId === categoryId;

                      return (
                        <button
                          key={categoryId}
                          type="button"
                          onClick={() => setSelectedCategoryId(categoryId)}
                          className={`rounded-full px-3.5 py-1.5 text-xs sm:text-[13px] font-medium transition-colors ${
                            isSelected
                              ? 'bg-[#16A34A] text-white'
                              : 'bg-[#DBF6D8] text-[#135D3A] hover:bg-[#C8F0C5]'
                          }`}
                        >
                          {category.category}
                        </button>
                      );
                    })
                  )}
                </>
              )}
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {loadingEvents ? (
                <div className="col-span-full rounded-xl border border-[#E4E7EC] bg-white p-8 text-center text-[#64748B]">
                  Loading events...
                </div>
              ) : dynamicCards.length === 0 ? (
                <div className="col-span-full rounded-xl border border-[#E4E7EC] bg-white p-8 text-center text-[#64748B]">
                  {isMyView ? 'No registered events yet.' : 'No events found right now.'}
                </div>
              ) : (
                dynamicCards.map((event) => (
                <article
                  key={event.id}
                  className="overflow-hidden rounded-xl border border-[#E4E7EC] bg-white shadow-[0_1px_0_rgba(16,24,40,0.04)]"
                >
                  <img
                    src={event.image}
                    alt="Event card preview"
                    className="h-36 sm:h-40 w-full object-cover"
                    loading="lazy"
                  />

                  <div className="p-5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#3B82F6]">
                      {event.date} • {event.duration}
                    </p>

                    <h3 className="mt-3 text-xl leading-[1.2] font-extrabold text-[#101828]">
                      {event.title}
                    </h3>

                    <p className="mt-3 text-[0.9rem] leading-relaxed text-[#667085]">
                      {event.description}
                    </p>

                    <div className="mt-5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-xs text-[#475467]">
                        <div className="flex -space-x-2">
                          <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg"
                            alt="Interested attendee one"
                            className="h-6 w-6 rounded-full border-2 border-white object-cover"
                          />
                          <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg"
                            alt="Interested attendee two"
                            className="h-6 w-6 rounded-full border-2 border-white object-cover"
                          />
                          <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg"
                            alt="Interested attendee three"
                            className="h-6 w-6 rounded-full border-2 border-white object-cover"
                          />
                        </div>
                        <span className="font-medium">{event.interestedCount}</span>
                      </div>

                      {isMyView && event.canJoin && event.meetingLink ? (
                        <a
                          href={event.meetingLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-black"
                        >
                          Join Event
                        </a>
                      ) : (
                        <Link
                          to={`/events/${event.id}`}
                          className="inline-flex items-center justify-center rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-black"
                        >
                          {isMyView ? 'View Details' : 'Book Ticket'}
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
                ))
              )}
            </div>

            {!isMyView && (
              <div className="mt-10 text-center">
                <Link
                  to="/events/my"
                  className="inline-flex items-center justify-center rounded-full bg-[#111827] px-8 py-3 text-sm font-semibold text-white transition-colors hover:bg-black"
                >
                  View All Events
                </Link>
              </div>
            )}
          </div>
        </section>

        <section id="featured-workshop" className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pb-12 md:pb-16 lg:pb-20">
          <div className="mx-auto max-w-[1280px]">
            <h2 className="text-[clamp(1.9rem,3.2vw,3rem)] leading-tight font-bold tracking-[-0.02em] text-[#111827]">
              Featured Workshop for you
            </h2>

            <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1fr_1.28fr_1fr] gap-5 items-stretch">
              <div className="overflow-hidden rounded-3xl">
                <img
                  src={workshopLeftImage}
                  alt="Featured workshop left visual"
                  className="h-full min-h-[220px] w-full object-cover"
                  loading="lazy"
                />
              </div>

              <div className="rounded-3xl bg-[#E7E8F1] p-7 md:p-9 flex flex-col justify-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#1D4ED8]">Featured Workshop</p>
                <h3 className="mt-3 text-[clamp(1.9rem,2.7vw,3.2rem)] leading-[1.03] font-extrabold tracking-[-0.02em] text-[#111827] max-w-[520px]">
                  {featuredEvent?.event_name || 'Mastering Neural Networks in Modern UI'}
                </h3>
                <p className="mt-4 text-[0.98rem] leading-relaxed text-[#4B5563] max-w-[520px]">
                  {featuredEventDescription}
                </p>

                <div className="mt-8 flex flex-wrap items-end gap-5">
                  {featuredEvent ? (
                    <Link
                      to={`/events/${featuredEvent.id}`}
                      className="inline-flex items-center justify-center rounded-xl bg-[#22C55E] px-6 py-3 text-[0.96rem] font-semibold text-white transition-colors hover:bg-[#16A34A]"
                    >
                      Book Ticket
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center justify-center rounded-xl bg-[#94A3B8] px-6 py-3 text-[0.96rem] font-semibold text-white"
                    >
                      Coming Soon
                    </button>
                  )}
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6B7280]">Date</p>
                    <p className="text-lg font-semibold text-[#111827]">
                      {featuredEvent ? formatEventDateLabel(featuredEvent.start_date, featuredEvent.start_time) : 'Date TBA'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6B7280]">Duration</p>
                    <p className="text-lg font-semibold text-[#111827]">
                      {featuredEvent ? `${Number(featuredEvent.duration_min || 60)} Minutes` : 'TBA'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-3xl">
                <img
                  src={workshopRightImage}
                  alt="Featured workshop right visual"
                  className="h-full min-h-[220px] w-full object-cover"
                  loading="lazy"
                />
              </div>
            </div>

            <div className="mt-10 rounded-xl bg-white border border-[#EAECF0] p-5 sm:p-6 md:p-7">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-7 md:gap-10">
                <div className="max-w-[620px]">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#059669]">Newsletter</p>
                  <h3 className="mt-2 text-[clamp(1.7rem,3vw,2.85rem)] leading-[1.08] font-bold tracking-[-0.02em] text-[#101828]">
                    Stay in the Loop with Career Events &amp; Training Updates 🐼
                  </h3>
                  <button
                    type="button"
                    className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-[#0F172A] px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-black"
                  >
                    <span>✎</span>
                    <span>Subscribe Now</span>
                  </button>
                </div>

                <div className="md:flex-shrink-0 md:w-[170px] lg:w-[210px] mx-auto md:mx-0">
                  <img
                    src={newsletterImage}
                    alt="Newsletter icon"
                    className="w-full h-auto object-contain"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="w-full bg-white relative overflow-hidden pt-8 md:pt-12 lg:pt-16 pb-0">
          <div className="container-responsive mx-auto max-w-[1300px] px-4 md:px-6 lg:px-8 relative z-20 flex flex-col lg:flex-row gap-8 lg:gap-12">
            <div className="lg:w-[40%] text-center lg:text-left flex flex-col">
              <div className="inline-flex rounded-full bg-[#0F1729] px-4 py-2 text-xs font-bold text-white">FAQ's</div>
              <h2 className="mt-4 text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.05] font-semibold tracking-[-0.02em] text-[#0F1729]">
                Explore Our Key Services Offered
              </h2>
              <p className="mt-3 text-sm md:text-base leading-relaxed text-[#64748B] max-w-md mx-auto lg:mx-0">
                Check out how our event-focused services can help you network smarter, learn faster, and grow your career with confidence.
              </p>

              <div className="hidden lg:block mt-auto max-w-[280px] pb-20">
                <img src={faqPanda} alt="Thinking panda" className="w-full h-auto object-contain" loading="lazy" />
              </div>
            </div>

            <div className="lg:w-[60%] flex flex-col gap-3 pb-8 md:pb-12 lg:pb-20 w-full">
              {eventFaqs.map((faq, index) => (
                <div
                  key={faq.question}
                  className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white shadow-sm transition-shadow hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === index ? null : index)}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="text-sm sm:text-base lg:text-lg font-bold text-[#0F1729]">{faq.question}</span>
                    <span
                      className={`inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-[#F8FAFC] transition-transform ${
                        openFaq === index ? 'rotate-180' : ''
                      }`}
                    >
                      <svg className="h-4 w-4 text-[#667085]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </span>
                  </button>

                  <div
                    className={`grid transition-all duration-300 ease-in-out ${
                      openFaq === index ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-5 pb-5 text-sm sm:text-base leading-relaxed text-[#667085]">{faq.answer}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="absolute bottom-0 left-0 right-0 z-30 pointer-events-none">
            <img src={smallGrass} alt="Grass field" className="w-full h-auto" />
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
