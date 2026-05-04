import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { ArrowLeft, Calendar, Check, Circle, Clock3, Loader2 } from 'lucide-react';
import Navbar from '../../components/layout/Navbar';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import Footer from '../../components/layout/Footer';
import { useToast } from '../../context/ToastContext';
import {
  bookEventTicket,
  fetchEventRegistrationStatus,
  fetchPublicEventById,
} from '../../services/eventsApi';
import type { PublicEvent } from '../../types/event';
import {
  EVENT_IMAGE_PLACEHOLDER,
  buildEventUtcIso,
  formatEventDateLabel,
  formatEventTimeRangeLabel,
  getClosedReasonLabel,
  getErrorMessage,
} from './utils';

function stripHtml(value: string) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseListItemsFromHtml(value: string): string[] {
  const matches = Array.from(String(value || '').matchAll(/<li[^>]*>(.*?)<\/li>/gi));
  return matches.map((match) => stripHtml(match[1])).filter(Boolean);
}

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isSignedIn, getToken } = useAuth();
  const { showToast } = useToast();

  const eventId = Number(id || 0);

  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [booking, setBooking] = useState(false);
  const [registrationLoading, setRegistrationLoading] = useState(false);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [registrationClosedReason, setRegistrationClosedReason] = useState<string | null>(null);
  const [canJoin, setCanJoin] = useState(false);
  const [meetingLink, setMeetingLink] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isInteger(eventId) || eventId <= 0) {
      setError('Invalid event id.');
      setLoading(false);
      return;
    }

    let isMounted = true;

    async function loadEvent() {
      try {
        setLoading(true);
        setError(null);
        const data = await fetchPublicEventById(eventId);
        if (!isMounted) {
          return;
        }

        setEvent(data);
        setRegistrationOpen(Boolean(data.registration_open ?? true));
        setRegistrationClosedReason(data.registration_closed_reason || null);
      } catch (loadError) {
        if (!isMounted) {
          return;
        }

        setError(getErrorMessage(loadError, 'Unable to load event details.'));
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void loadEvent();

    return () => {
      isMounted = false;
    };
  }, [eventId]);

  useEffect(() => {
    if (!isSignedIn || !eventId || eventId <= 0) {
      setAlreadyRegistered(false);
      setCanJoin(false);
      setMeetingLink(null);
      return;
    }

    let isMounted = true;

    async function loadRegistrationStatus() {
      try {
        setRegistrationLoading(true);
        const token = await getToken({ skipCache: true });
        if (!token) {
          return;
        }

        const data = await fetchEventRegistrationStatus(token, eventId);
        if (!isMounted) {
          return;
        }

        setAlreadyRegistered(Boolean(data.already_registered));
        setRegistrationOpen(Boolean(data.registration_open));
        setRegistrationClosedReason(data.registration_closed_reason || null);
        setCanJoin(Boolean(data.can_join));
        setMeetingLink(data.meeting_link || null);
      } catch {
        if (!isMounted) {
          return;
        }

        setAlreadyRegistered(false);
      } finally {
        if (isMounted) {
          setRegistrationLoading(false);
        }
      }
    }

    void loadRegistrationStatus();

    return () => {
      isMounted = false;
    };
  }, [eventId, getToken, isSignedIn]);

  const handleBook = async () => {
    if (!event) {
      return;
    }

    if (!isSignedIn) {
      showToast('Please sign in to continue booking.', 'error');
      navigate('/login', { state: { returnTo: `/events/${event.id}` } });
      return;
    }

    if (alreadyRegistered) {
      showToast('You are already registered for this event.', 'info');
      return;
    }

    if (!effectiveRegistrationOpen) {
      showToast(getClosedReasonLabel(effectiveClosedReason), 'error');
      return;
    }

    try {
      setBooking(true);
      const token = await getToken({ skipCache: true });
      if (!token) {
        throw new Error('Unable to authenticate your request. Please try again.');
      }

      const response = await bookEventTicket(token, event.id, {
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });

      if (response.booking_type === 'paid' && response.checkout_url) {
        window.location.assign(response.checkout_url);
        return;
      }

      setAlreadyRegistered(true);
      setCanJoin(Boolean(response.meeting_link));
      setMeetingLink(response.meeting_link || null);
      showToast('Booking confirmed. See you at the event!', 'success');
    } catch (bookError) {
      showToast(getErrorMessage(bookError, 'Unable to book this event right now.'), 'error');
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        {isSignedIn ? <DashboardNavbar /> : <Navbar />}
        <main className="mx-auto flex min-h-[55vh] max-w-[1280px] items-center justify-center px-4 py-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D0D5DD] bg-white px-4 py-2 text-sm text-[#475467]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading event details...
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        {isSignedIn ? <DashboardNavbar /> : <Navbar />}
        <main className="mx-auto max-w-[1280px] px-4 py-10">
          <Link
            to="/events"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#111827] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Event
          </Link>
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error || 'Event not found.'}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const cleanDescription = stripHtml(event.event_description || '');
  const curriculumPoints = parseListItemsFromHtml(event.event_description || '');
  const hostsFromEvent = Array.isArray((event as any).hosts) ? (event as any).hosts : [];
  const coHostsFromEvent = Array.isArray((event as any).co_hosts) ? (event as any).co_hosts : [];

  const primaryHostRaw =
    (event as any).primary_host ||
    hostsFromEvent.find((host: any) => Boolean(host?.is_primary)) ||
    null;

  const primaryHost = {
    name:
      String(primaryHostRaw?.name || primaryHostRaw?.host_name || '').trim() ||
      'Host not provided',
    image:
      String(primaryHostRaw?.image || primaryHostRaw?.host_image || '').trim() ||
      EVENT_IMAGE_PLACEHOLDER,
  };

  const normalizedCoHosts = (coHostsFromEvent.length ? coHostsFromEvent : hostsFromEvent)
    .filter((host: any) => !Boolean(host?.is_primary))
    .map((host: any) => ({
      name: String(host?.name || host?.host_name || '').trim(),
      image: String(host?.image || host?.host_image || '').trim() || EVENT_IMAGE_PLACEHOLDER,
    }))
    .filter((host: { name: string }) => host.name.length > 0);

  const durationMinutes = Number(event.duration_min || 90);
  const eventTimezone = String(event.timezone || 'UTC');
  const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || eventTimezone;
  const eventStartIso = buildEventUtcIso(event.start_date, event.start_time);
  const eventStart = eventStartIso ? new Date(eventStartIso) : null;
  const eventEnd = eventStart
    ? new Date(eventStart.getTime() + Math.max(1, durationMinutes) * 60 * 1000)
    : null;
  const isPastEventByTime = eventEnd ? Date.now() >= eventEnd.getTime() : false;
  const isStartedByTime = !isPastEventByTime && eventStart
    ? Date.now() >= eventStart.getTime()
    : false;
  const localClosedReason = registrationOpen
    ? (isPastEventByTime ? 'event_ended' : isStartedByTime ? 'event_started' : null)
    : null;
  const effectiveRegistrationOpen = registrationOpen && !localClosedReason;
  const effectiveClosedReason = registrationOpen ? localClosedReason : registrationClosedReason;
  const userLocalTimeRange = formatEventTimeRangeLabel(
    event.start_date,
    event.start_time,
    durationMinutes,
    userTimezone,
  );

  const paymentAmount = Number(event.payment_amount || 0);
  const totalFee = Number(paymentAmount.toFixed(2));

  const enrolledCount = Number(event.total_registered || 0);
  const capacity = Number(event.capacity || 0);
  const enrollmentRatio =
    capacity > 0 ? Math.min(100, Math.round((enrolledCount / capacity) * 100)) : 0;

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729]">
      {isSignedIn ? <DashboardNavbar /> : <Navbar />}

      <main className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <Link
          to="/events"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#111827] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Event
        </Link>

        <section className="mt-5 space-y-6">
          <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
            <div className="relative">
              <img
                src={event.cover_image || EVENT_IMAGE_PLACEHOLDER}
                alt={event.event_name}
                className="h-[220px] w-full object-cover sm:h-[300px] md:h-[360px]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

              <div className="absolute inset-x-5 bottom-5 text-white">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.12em]">
                  <span className="rounded-full bg-white/85 px-2 py-1 font-semibold text-[#344054]">Masterclass</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {formatEventDateLabel(event.start_date, event.start_time)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock3 className="h-3 w-3" />
                    {durationMinutes} mins
                  </span>
                </div>
                <h1 className="max-w-[760px] text-[clamp(1.7rem,4vw,3.3rem)] font-extrabold leading-[0.98]">
                  {event.event_name}
                </h1>
              </div>
            </div>

            <div className="grid grid-cols-1 border-t border-[#EAECF0] lg:grid-cols-[2fr_1fr]">
              <section className="border-r border-[#EAECF0] p-5 sm:p-6">
                <h2 className="text-[30px] leading-none font-extrabold text-[#111827]">Event Curriculum</h2>
                {cleanDescription && (
                  <p className="mt-4 text-sm leading-relaxed text-[#667085]">{cleanDescription}</p>
                )}

                <div className="mt-6 rounded-xl border border-[#EAECF0] bg-white p-4">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 overflow-hidden rounded-full bg-[#F2F4F7]">
                      <img
                        src={primaryHost.image}
                        alt={primaryHost.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#111827]">{primaryHost.name}</p>
                      <p className="text-xs text-[#667085]">Primary Host</p>
                    </div>
                  </div>
                </div>

                {curriculumPoints.length > 0 && (
                  <div className="mt-5">
                    <h3 className="text-lg font-bold text-[#111827]">What you'll master:</h3>
                    <ul className="mt-3 space-y-2">
                      {curriculumPoints.map((point, index) => (
                        <li key={`${point}-${index}`} className="flex items-start gap-2 text-sm text-[#475467]">
                          <Circle className="mt-1 h-2.5 w-2.5 fill-[#12B76A] text-[#12B76A]" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              <aside className="p-5 sm:p-6">
                <h2 className="text-2xl font-extrabold text-[#111827]">Select Your Slot</h2>
                <p className="mt-2 text-xs text-[#667085]">Reserve your place in the upcoming session.</p>

                <div className="mt-4 rounded-lg border border-[#12B76A] bg-[#ECFDF3] px-3 py-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#111827]">{userLocalTimeRange}</p>
                    <Check className="h-4 w-4 text-[#12B76A]" />
                  </div>
                  <p className="mt-1 text-[10px] text-[#667085]">Your timezone ({userTimezone})</p>
                </div>

                <div className="mt-4 rounded-lg bg-[#EDECF6] p-3 text-sm">
                  <div className="flex items-center justify-between text-base font-extrabold text-[#111827]">
                    <span>Total Fee</span>
                    <span className="text-[#099250]">${totalFee.toFixed(2)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleBook}
                  disabled={booking || alreadyRegistered || !effectiveRegistrationOpen}
                  className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#099250] px-4 text-sm font-bold text-white transition-colors hover:bg-[#087443] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {booking ? 'Processing...' : alreadyRegistered ? 'Already Registered' : 'Confirm Booking'}
                </button>

                {!effectiveRegistrationOpen && (
                  <p className="mt-3 text-xs text-[#B42318]">
                    {getClosedReasonLabel(effectiveClosedReason)}
                  </p>
                )}

                {registrationLoading && (
                  <p className="mt-3 text-xs text-[#667085]">Checking your registration status...</p>
                )}

                {!registrationLoading && alreadyRegistered && canJoin && meetingLink && (
                  <a
                    href={meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-lg border border-[#099250] text-sm font-semibold text-[#099250] hover:bg-[#ECFDF3]"
                  >
                    Join Event
                  </a>
                )}
              </aside>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <section className="rounded-xl bg-[#F9FAFB] p-5 sm:p-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#12B76A]">Hosts & Speakers</p>

                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
                  <div className="rounded-xl border border-[#E4E7EC] bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">Primary Host</p>
                    <div className="mt-4 flex flex-col items-center text-center">
                      <div className="h-24 w-24 overflow-hidden rounded-full border border-[#E4E7EC] bg-[#F2F4F7]">
                        <img
                          src={primaryHost.image}
                          alt={primaryHost.name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      </div>
                      <p className="mt-3 text-base font-semibold text-[#111827]">{primaryHost.name}</p>
                      <p className="mt-1 text-xs text-[#667085]">Primary Host</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E4E7EC] bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">Co-hosts</p>
                    {normalizedCoHosts.length > 0 ? (
                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {normalizedCoHosts.map((host, index) => (
                          <div
                            key={`${host.name}-${index}`}
                            className="rounded-lg border border-[#EAECF0] bg-[#F8FAFC] px-3 py-4 text-center"
                          >
                            <div className="mx-auto h-14 w-14 overflow-hidden rounded-full border border-[#E4E7EC] bg-[#F2F4F7]">
                              <img
                                src={host.image}
                                alt={host.name || 'Co-host'}
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            </div>
                            <p className="mt-2 text-sm font-medium text-[#111827] line-clamp-2">{host.name}</p>
                            <p className="mt-1 text-[11px] text-[#667085]">Co-host</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-[#667085]">No co-hosts listed for this event.</p>
                    )}
                  </div>
                </div>
              </section>

              <section className="rounded-xl bg-[#EDECF6] p-5 sm:p-6">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <h2 className="text-[30px] leading-none font-extrabold text-[#111827]">Enrolled Members</h2>
                    <p className="mt-2 text-sm text-[#667085]">Join a community of elite digital curators.</p>
                  </div>
                  <p className="text-sm font-semibold text-[#344054]">
                    <span className="text-2xl font-extrabold text-[#099250]">{enrolledCount}</span>
                    {capacity > 0 ? ` / ${capacity} seats taken` : ' enrolled'}
                  </p>
                </div>

                <div className="mt-4 h-2 rounded-full bg-[#D0D5DD]">
                  <div
                    className="h-2 rounded-full bg-[#12B76A]"
                    style={{ width: `${Math.max(0, enrollmentRatio)}%` }}
                  />
                </div>

                <p className="mt-4 text-sm text-[#667085]">
                  Registrations are updated from the live event data.
                </p>
              </section>

              {Array.isArray(event.suggested_events) && event.suggested_events.length > 0 && (
                <section>
                  <h2 className="text-[36px] font-extrabold leading-none text-[#111827]">Suggested Events for you!</h2>
                  <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {event.suggested_events.slice(0, 3).map((item) => (
                      <article
                        key={item.id}
                        className="overflow-hidden rounded-xl border border-[#E4E7EC] bg-white shadow-[0_1px_0_rgba(16,24,40,0.04)]"
                      >
                        <img
                          src={item.cover_image || EVENT_IMAGE_PLACEHOLDER}
                          alt={item.event_name}
                          className="h-36 w-full object-cover sm:h-40"
                          loading="lazy"
                        />

                        <div className="p-5">
                          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#3B82F6]">
                            {formatEventDateLabel(item.start_date, item.start_time)} - {Number(item.duration_min || 60)} Minutes
                          </p>
                          <h3 className="mt-3 line-clamp-2 text-xl font-extrabold leading-[1.2] text-[#101828]">{item.event_name}</h3>
                          <p className="mt-3 line-clamp-2 text-[0.9rem] leading-relaxed text-[#667085]">
                            {stripHtml(item.event_description || '') || 'Join this event to learn from leading experts.'}
                          </p>
                          <div className="mt-5 flex items-center justify-between gap-3">
                            <span className="text-xs font-medium text-[#475467]">{Number(item.total_registered || 0)}+ interested</span>
                            <Link
                              to={`/events/${item.id}`}
                              className="inline-flex items-center justify-center rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-black"
                            >
                              Book Ticket
                            </Link>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
