import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Loader2,
  Search,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import Navbar from '../../components/layout/Navbar';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import Footer from '../../components/layout/Footer';
import { useToast } from '../../context/ToastContext';
import {
  fetchMyEventRegistrations,
  fetchPublicEventCategories,
  fetchPublicEvents,
} from '../../services/eventsApi';
import type {
  AdminEventCategory,
  MyEventRegistrationItem,
  PublicEvent,
  PublicEventsMeta,
} from '../../types/event';
import {
  EVENT_IMAGE_PLACEHOLDER,
  formatEventDateLabel,
  formatEventPriceLabel,
  formatEventTimeRangeLabel,
  getClosedReasonLabel,
  getErrorMessage,
  getSeatsMetaLabel,
} from './utils';

interface EventsPageProps {
  mode?: 'discover' | 'my';
}

const PAGE_LIMIT = 9;

const DEFAULT_META: PublicEventsMeta = {
  total: 0,
  page: 1,
  limit: PAGE_LIMIT,
  totalPages: 1,
};

function EventCard({
  event,
  myView,
}: {
  event: PublicEvent | MyEventRegistrationItem;
  myView: boolean;
}) {
  const meetingLink = myView ? event.meeting_link || null : null;
  const canJoin = myView ? Boolean((event as MyEventRegistrationItem).can_join) : false;
  const paymentStatus = myView
    ? String((event as MyEventRegistrationItem).payment_status || '').toLowerCase()
    : '';

  const registrationOpen = Boolean(event.registration_open);
  const closedReason = event.registration_closed_reason || null;

  return (
    <article className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_1px_0_rgba(16,24,40,0.04)] transition-shadow hover:shadow-md">
      <div className="relative h-44 overflow-hidden bg-[#E6E8EC]">
        <img
          src={event.cover_image || EVENT_IMAGE_PLACEHOLDER}
          alt={event.event_name}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        <div className="absolute left-4 top-4 inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#0F1729]">
          {formatEventPriceLabel(Boolean(event.is_free), Number(event.payment_amount || 0))}
        </div>
      </div>

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(event.categories || []).slice(0, 2).map((category) => (
            <span
              key={category.id}
              className="rounded-full bg-[#DBF6D8] px-2 py-0.5 text-[10px] font-semibold text-[#166534]"
            >
              {category.category}
            </span>
          ))}
          {event.status === 'closed' && (
            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
              Closed
            </span>
          )}
        </div>

        <div>
          <h3 className="line-clamp-2 text-xl font-black leading-tight text-[#111827]">
            {event.event_name}
          </h3>
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#667085]">
            {event.event_description || 'Career event details available on the full event page.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 text-xs text-[#475467]">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5 text-[#059669]" />
            <span>{formatEventDateLabel(event.start_date, event.start_time)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock3 className="h-3.5 w-3.5 text-[#059669]" />
            <span>
              {formatEventTimeRangeLabel(
                event.start_date,
                event.start_time,
                Number(event.duration_min || 60),
                String(event.timezone || 'UTC'),
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5 text-[#059669]" />
            <span>{getSeatsMetaLabel(event.capacity, event.total_registered)}</span>
          </div>
        </div>

        {myView ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-xs">
            <p className="font-semibold text-[#111827]">
              {canJoin ? 'Registered and ready to join.' : 'Registration found.'}
            </p>
            {!canJoin && paymentStatus === 'pending' && (
              <p className="mt-1 text-[#B45309]">Payment is still pending. Meeting link unlocks after payment confirmation.</p>
            )}
            {!canJoin && paymentStatus && paymentStatus !== 'pending' && (
              <p className="mt-1 text-[#667085]">Current payment status: {paymentStatus}</p>
            )}
          </div>
        ) : (
          !registrationOpen && (
            <div className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs text-rose-700">
              {getClosedReasonLabel(closedReason)}
            </div>
          )
        )}

        <div className="flex items-center gap-3 pt-2">
          <Link
            to={`/events/${event.id}`}
            className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#111827] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-black"
          >
            {myView ? 'View Details' : 'View & Book'}
          </Link>

          {myView && canJoin && meetingLink && (
            <a
              href={meetingLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-xl border border-[#059669] px-4 py-2.5 text-sm font-bold text-[#059669] transition-colors hover:bg-[#ECFDF5]"
            >
              Join
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default function EventsPage({ mode = 'discover' }: EventsPageProps) {
  const { isSignedIn, getToken } = useAuth();
  const { showToast } = useToast();

  const isMyView = mode === 'my';

  const [categories, setCategories] = useState<AdminEventCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);

  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [meta, setMeta] = useState<PublicEventsMeta>(DEFAULT_META);
  const [eventsLoading, setEventsLoading] = useState(false);

  const [myEvents, setMyEvents] = useState<MyEventRegistrationItem[]>([]);
  const [myEventsLoading, setMyEventsLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

  useEffect(() => {
    if (isMyView) {
      return;
    }

    let isMounted = true;

    const loadCategories = async () => {
      setCategoriesLoading(true);
      try {
        const response = await fetchPublicEventCategories();
        if (!isMounted) {
          return;
        }
        setCategories(response);
      } catch (fetchError) {
        if (!isMounted) {
          return;
        }
        setCategories([]);
      } finally {
        if (isMounted) {
          setCategoriesLoading(false);
        }
      }
    };

    void loadCategories();

    return () => {
      isMounted = false;
    };
  }, [isMyView]);

  useEffect(() => {
    if (isMyView) {
      return;
    }

    let isMounted = true;

    const loadEvents = async () => {
      setEventsLoading(true);
      setError(null);

      try {
        const response = await fetchPublicEvents({
          page,
          limit: PAGE_LIMIT,
          search: search || undefined,
          category_id: selectedCategoryId || undefined,
        });

        if (!isMounted) {
          return;
        }

        setEvents(response.data || []);
        setMeta(response.meta || DEFAULT_META);
      } catch (fetchError) {
        if (!isMounted) {
          return;
        }

        setError(getErrorMessage(fetchError, 'Failed to load events. Please try again.'));
        setEvents([]);
        setMeta(DEFAULT_META);
      } finally {
        if (isMounted) {
          setEventsLoading(false);
        }
      }
    };

    void loadEvents();

    return () => {
      isMounted = false;
    };
  }, [isMyView, page, search, selectedCategoryId]);

  useEffect(() => {
    if (!isMyView) {
      return;
    }

    let isMounted = true;

    const loadMyEvents = async () => {
      setMyEventsLoading(true);
      setError(null);

      try {
        const token = await getToken();
        if (!token) {
          throw new Error('Authentication is required.');
        }

        const response = await fetchMyEventRegistrations(token);

        if (!isMounted) {
          return;
        }

        setMyEvents(response.data || []);
      } catch (fetchError) {
        if (!isMounted) {
          return;
        }

        const message = getErrorMessage(fetchError, 'Failed to load your registered events.');
        setError(message);
        showToast(message, 'error');
      } finally {
        if (isMounted) {
          setMyEventsLoading(false);
        }
      }
    };

    void loadMyEvents();

    return () => {
      isMounted = false;
    };
  }, [getToken, isMyView, showToast]);

  const onSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const onClearFilters = () => {
    setSearchInput('');
    setSearch('');
    setSelectedCategoryId(null);
    setPage(1);
  };

  const activeEvents = useMemo(() => {
    if (isMyView) {
      return myEvents;
    }

    return events;
  }, [events, isMyView, myEvents]);

  const showLoading = isMyView ? myEventsLoading : eventsLoading;
  const activePage = meta.page || 1;
  const totalPages = Math.max(1, Number(meta.totalPages || 1));

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729]">
      {isSignedIn ? <DashboardNavbar /> : <Navbar />}

      <main className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <section className="overflow-hidden rounded-3xl border border-[#DFE4EA] bg-[radial-gradient(circle_at_top_right,#dff8e8_0%,#f6f4ea_45%,#f6f4ea_100%)] px-5 py-7 sm:px-8 sm:py-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#059669]">
                Career Events
              </div>
              <h1 className="mt-4 text-[clamp(1.9rem,4.3vw,3.25rem)] font-black leading-[1.05] tracking-tight text-[#0B1324]">
                {isMyView ? 'My Event Registrations' : 'Discover Events That Move Your Career Forward'}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#5B6678] sm:text-base">
                {isMyView
                  ? 'Track your registrations, check payment status, and jump into your upcoming sessions from one place.'
                  : 'Explore live workshops and expert sessions, reserve your seat instantly, and manage everything from your dashboard.'}
              </p>
            </div>

            <div className="flex items-center gap-2 self-start rounded-full bg-white p-1">
              <Link
                to="/events"
                className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                  !isMyView
                    ? 'bg-[#111827] text-white'
                    : 'text-[#4B5563] hover:bg-[#F3F4F6]'
                }`}
              >
                Discover
              </Link>
              {isSignedIn && (
                <Link
                  to="/events/my"
                  className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                    isMyView
                      ? 'bg-[#111827] text-white'
                      : 'text-[#4B5563] hover:bg-[#F3F4F6]'
                  }`}
                >
                  My Events
                </Link>
              )}
            </div>
          </div>
        </section>

        {!isMyView && (
          <section className="mt-6 rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
            <form onSubmit={onSearchSubmit} className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A2B3]" />
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  type="text"
                  placeholder="Search events by title"
                  className="h-11 w-full rounded-xl border border-[#D0D5DD] pl-9 pr-3 text-sm outline-none transition-colors focus:border-[#059669]"
                />
              </div>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-[#111827] px-5 text-sm font-bold text-white transition-colors hover:bg-black"
              >
                Search
              </button>

              <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-[#D0D5DD] px-5 text-sm font-bold text-[#344054] transition-colors hover:bg-[#F9FAFB]"
              >
                Clear
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryId(null);
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategoryId === null
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-[#DBF6D8] text-[#166534] hover:bg-[#C8F0C5]'
                }`}
              >
                All Categories
              </button>

              {categories.map((category) => {
                const categoryId = Number(category.id);
                const active = selectedCategoryId === categoryId;

                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategoryId(categoryId);
                      setPage(1);
                    }}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#111827] text-white'
                        : 'bg-[#F2F4F7] text-[#344054] hover:bg-[#E4E7EC]'
                    }`}
                  >
                    {category.category}
                  </button>
                );
              })}

              {categoriesLoading && <Loader2 className="h-4 w-4 animate-spin text-[#667085]" />}
            </div>
          </section>
        )}

        <section className="mt-7">
          {error && (
            <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {showLoading ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D0D5DD] bg-white text-[#667085]">
              <Loader2 className="mb-3 h-6 w-6 animate-spin" />
              <p className="text-sm font-medium">Loading events...</p>
            </div>
          ) : activeEvents.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {activeEvents.map((event) => (
                  <EventCard key={event.id} event={event} myView={isMyView} />
                ))}
              </div>

              {!isMyView && totalPages > 1 && (
                <div className="mt-7 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((previous) => Math.max(1, previous - 1))}
                    disabled={activePage <= 1}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white text-[#344054] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <span className="min-w-[128px] text-center text-sm font-semibold text-[#344054]">
                    Page {activePage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() => setPage((previous) => Math.min(totalPages, previous + 1))}
                    disabled={activePage >= totalPages}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white text-[#344054] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#D0D5DD] bg-white p-10 text-center">
              <Ticket className="mx-auto h-9 w-9 text-[#98A2B3]" />
              <h2 className="mt-3 text-lg font-bold text-[#111827]">
                {isMyView ? 'No registrations yet' : 'No events found'}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#667085]">
                {isMyView
                  ? 'You have not booked any events yet. Browse available sessions and reserve your first seat.'
                  : 'Try changing your search or category filter. New events are added regularly.'}
              </p>
              <div className="mt-5 flex items-center justify-center gap-2">
                {isMyView ? (
                  <Link
                    to="/events"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#111827] px-4 py-2.5 text-sm font-bold text-white hover:bg-black"
                  >
                    <Sparkles className="h-4 w-4" />
                    Browse Events
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={onClearFilters}
                    className="rounded-xl border border-[#D0D5DD] px-4 py-2.5 text-sm font-bold text-[#344054] hover:bg-[#F9FAFB]"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
