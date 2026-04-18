import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth, useUser } from '@clerk/clerk-react';
import { ArrowLeft, CalendarPlus, CheckCircle2, Loader2 } from 'lucide-react';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { formatUtcToLocal, parseUtcTimestamp } from '../../lib/dateTime';
import { fetchEventRegistrationStatus, fetchMyEventRegistrations } from '../../services/eventsApi';
import type { EventBookingResponse, MyEventRegistrationItem } from '../../types/event';
import {
  buildEventUtcIso,
  formatEventDateLabel,
  getErrorMessage,
} from './utils';

type EventBookingState = {
  booking?: EventBookingResponse;
};

function formatCalendarDate(value: Date): string {
  return value.toISOString().replace(/-|:|\.\d\d\d/g, '');
}

export default function EventBookingSuccessPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { getToken } = useAuth();
  const { user } = useUser();

  const state = location.state as EventBookingState | null;
  const bookingFromState = state?.booking;

  const eventIdFromQuery = Number(searchParams.get('event_id') || 0);

  const [fallbackRegistration, setFallbackRegistration] =
    useState<MyEventRegistrationItem | null>(null);
  const [fallbackLoading, setFallbackLoading] = useState(false);
  const [fallbackError, setFallbackError] = useState<string | null>(null);
  const [statusMeetingLink, setStatusMeetingLink] = useState<string | null>(null);

  useEffect(() => {
    if (bookingFromState?.event || !Number.isInteger(eventIdFromQuery) || eventIdFromQuery <= 0) {
      return;
    }

    let isMounted = true;

    const loadFallbackEvent = async () => {
      setFallbackLoading(true);
      setFallbackError(null);

      try {
        const token = await getToken();
        if (!token) {
          throw new Error('Authentication required.');
        }

        const response = await fetchMyEventRegistrations(token);
        if (!isMounted) {
          return;
        }

        const registration = (response.data || []).find(
          (item) => Number(item.id) === eventIdFromQuery,
        );

        if (!registration) {
          throw new Error('We could not find this booking in your registrations yet.');
        }

        setFallbackRegistration(registration);
      } catch (loadError) {
        if (!isMounted) {
          return;
        }

        setFallbackError(
          getErrorMessage(loadError, 'Unable to load your latest booking details.'),
        );
      } finally {
        if (isMounted) {
          setFallbackLoading(false);
        }
      }
    };

    void loadFallbackEvent();

    return () => {
      isMounted = false;
    };
  }, [bookingFromState?.event, eventIdFromQuery, getToken]);

  const resolvedEvent = useMemo(() => {
    if (bookingFromState?.event) {
      return bookingFromState.event;
    }

    if (!fallbackRegistration) {
      return null;
    }

    return {
      id: fallbackRegistration.id,
      event_name: fallbackRegistration.event_name,
      cover_image: fallbackRegistration.cover_image || null,
      start_date: fallbackRegistration.start_date,
      start_time: fallbackRegistration.start_time,
      duration_min: Number(fallbackRegistration.duration_min || 60),
      timezone: fallbackRegistration.timezone || 'UTC',
      is_free: Boolean(fallbackRegistration.is_free),
      payment_amount: Number(fallbackRegistration.payment_amount || 0),
    };
  }, [bookingFromState?.event, fallbackRegistration]);

  const resolvedEventId = Number(resolvedEvent?.id || eventIdFromQuery || 0);

  useEffect(() => {
    if (!Number.isInteger(resolvedEventId) || resolvedEventId <= 0) {
      setStatusMeetingLink(null);
      return;
    }

    let isMounted = true;

    const loadRegistrationStatus = async () => {
      try {
        const token = await getToken({ skipCache: true });
        if (!token) {
          return;
        }

        const status = await fetchEventRegistrationStatus(token, resolvedEventId);
        if (!isMounted) {
          return;
        }

        setStatusMeetingLink(status.meeting_link || null);
      } catch {
        if (!isMounted) {
          return;
        }

        setStatusMeetingLink(null);
      }
    };

    void loadRegistrationStatus();

    return () => {
      isMounted = false;
    };
  }, [getToken, resolvedEventId]);

  const meetingLink =
    statusMeetingLink ||
    bookingFromState?.meeting_link ||
    fallbackRegistration?.meeting_link ||
    ((resolvedEvent as { meeting_link?: string | null } | null)?.meeting_link ?? null);

  const attendeeName = useMemo(() => {
    const fullName = String(user?.fullName || '').trim();
    if (fullName) {
      return fullName;
    }

    const firstAndLastName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
    if (firstAndLastName) {
      return firstAndLastName;
    }

    return 'Registered Delegate';
  }, [user?.firstName, user?.fullName, user?.lastName]);

  const eventTimezone = String(resolvedEvent?.timezone || 'UTC');
  const eventDuration = Number(resolvedEvent?.duration_min || 60);
  const eventStartIso = resolvedEvent
    ? buildEventUtcIso(resolvedEvent.start_date, resolvedEvent.start_time)
    : '';

  const eventStartDate = parseUtcTimestamp(eventStartIso);
  const eventEndDate = eventStartDate
    ? new Date(eventStartDate.valueOf() + eventDuration * 60 * 1000)
    : null;

  const eventDateLabel = resolvedEvent
    ? formatUtcToLocal(eventStartIso, {
        timeZone: eventTimezone,
        format: 'MMM D, YYYY',
        fallback: formatEventDateLabel(resolvedEvent.start_date, resolvedEvent.start_time),
      })
    : 'TBA';

  const eventTimeLabel = resolvedEvent
    ? formatUtcToLocal(eventStartIso, {
        timeZone: eventTimezone,
        format: 'hh:mm A z',
        fallback: 'Time TBA',
      })
    : 'Time TBA';

  const eventSerial = useMemo(() => {
    if (!resolvedEvent) {
      return 'EA-000000-0000';
    }

    const dateCode = String(resolvedEvent.start_date || '')
      .replace(/-/g, '')
      .slice(2, 8);
    const eventCode = String(resolvedEvent.id || eventIdFromQuery || 0).padStart(4, '0');

    return `EA-${dateCode || '000000'}-${eventCode}`;
  }, [resolvedEvent, eventIdFromQuery]);

  const locationLabel = meetingLink
    ? 'Online Event'
    : 'Location details shared in email';

  const googleCalendarUrl = useMemo(() => {
    if (!resolvedEvent || !eventStartDate || !eventEndDate) {
      return null;
    }

    const start = new Date(eventStartDate.valueOf());
    const end = new Date(eventEndDate.valueOf());
    const title = resolvedEvent.event_name;
    const description = `Registration confirmed for ${resolvedEvent.event_name}.`;

    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${formatCalendarDate(start)}/${formatCalendarDate(end)}&details=${encodeURIComponent(description)}&location=${encodeURIComponent(locationLabel)}`;
  }, [eventEndDate, eventStartDate, locationLabel, resolvedEvent]);

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729]">
      <DashboardNavbar />
      <main className="mx-auto w-full max-w-[980px] px-4 pb-12 pt-8 sm:px-6 lg:px-8 lg:pt-10">
        <section className="flex flex-col items-center">
          <div className="relative w-full">
            <div className="mb-6 sm:absolute sm:left-0 sm:top-1 sm:mb-0">
              <Link
                to={resolvedEvent ? `/events/${resolvedEvent.id}` : '/events'}
                className="inline-flex items-center gap-2 text-base font-semibold text-[#00A859] hover:opacity-80"
              >
                <ArrowLeft className="h-4 w-4 text-[#111827]" />
                Go to Event
              </Link>
            </div>

            <div className="mx-auto max-w-[520px] text-center">
              <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#CFEEDB]">
                <CheckCircle2 className="h-8 w-8 text-[#00A859]" />
              </div>
              <h1 className="mt-5 text-[clamp(1.85rem,4vw,2.8rem)] font-black tracking-tight text-[#111827]">
                Registration Confirmed
              </h1>
              <p className="mx-auto mt-3 max-w-[520px] text-sm leading-relaxed text-[#6B7280] sm:text-[18px]">
                Your session is confirmed. We&apos;ve sent a calendar invitation and receipt to your email address.
              </p>
            </div>
          </div>

          {fallbackLoading && !resolvedEvent && (
            <div className="mt-8 flex w-full max-w-[760px] items-center justify-center gap-2 rounded-2xl border border-[#E4E7EC] bg-[#F9FAFB] px-4 py-4 text-sm text-[#667085]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading booking details...
            </div>
          )}

          {!fallbackLoading && !resolvedEvent && (
            <div className="mt-8 w-full max-w-[760px] rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-800">
              {fallbackError || 'Booking is confirmed, but event details are still syncing.'}
            </div>
          )}

          {resolvedEvent && (
            <div className="mt-8 w-full max-w-[760px] overflow-hidden rounded-[22px] border border-[#E5E7EB] bg-white shadow-[0_20px_45px_-28px_rgba(16,24,40,0.45)]">
              <div className="grid grid-cols-1 md:grid-cols-[42%_58%]">
                <section className="relative min-h-[320px] overflow-hidden bg-[#004AC6] p-5 sm:p-6">
                  {resolvedEvent.cover_image && (
                    <img
                      src={resolvedEvent.cover_image}
                      alt={resolvedEvent.event_name}
                      className="absolute inset-0 h-full w-full object-cover opacity-35 mix-blend-screen"
                    />
                  )}
                  <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,74,198,0.2)_0%,rgba(0,34,111,0.84)_100%)]" />

                  <div className="relative z-10 flex h-full flex-col justify-between">
                    <div>
                      <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-white/80">
                        Event Serial
                      </p>
                      <p className="mt-2 text-[11px] font-medium tracking-[0.08em] text-white/90">
                        {eventSerial}
                      </p>
                    </div>

                    <div className="pb-2">
                      <span className="mb-4 block h-10 w-[2px] rounded bg-white/85" />
                      <h2 className="max-w-[230px] text-[clamp(1.8rem,3vw,2.5rem)] font-black leading-[1.06] text-white">
                        {resolvedEvent.event_name}
                      </h2>
                    </div>
                  </div>
                </section>

                <section className="bg-[#F8FAFC] px-6 py-6 sm:px-7 sm:py-7">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
                    Delegate
                  </p>
                  <p className="mt-1 text-[34px] font-extrabold leading-[1.05] text-[#111827]">{attendeeName}</p>

                  <div className="mt-7 grid grid-cols-2 gap-5">
                    <div>
                      <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[#6B7280]">Date</p>
                      <p className="mt-1 text-base font-semibold text-[#111827]">{eventDateLabel}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[#6B7280]">Time</p>
                      <p className="mt-1 text-base font-semibold text-[#111827]">{eventTimeLabel}</p>
                    </div>
                  </div>

                  <div className="mt-6">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[#6B7280]">Location</p>
                    <p className="mt-1 text-base font-semibold text-[#111827]">{locationLabel}</p>
                    {meetingLink && (
                      <a
                        href={meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 block max-w-full truncate text-sm font-semibold text-[#004AC6] underline-offset-2 hover:underline"
                      >
                        {meetingLink}
                      </a>
                    )}
                    {!meetingLink && (
                      <p className="mt-2 text-xs text-[#6B7280]">
                        Meeting link will appear here once available.
                      </p>
                    )}
                  </div>

                  <div className="mt-6 border-t border-dashed border-[#D0D5DD] pt-5">
                    <p className="max-w-[300px] text-[12px] leading-relaxed text-[#6B7280]">
                      Present this digital event pass at check-in. Event access details are also available in your confirmation email.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      {googleCalendarUrl ? (
                        <a
                          href={googleCalendarUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#00A859] px-4 text-sm font-bold text-white transition-colors hover:bg-[#00934D]"
                        >
                          <CalendarPlus className="h-4 w-4" />
                          Add to Calendar
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#9CA3AF] px-4 text-sm font-bold text-white"
                        >
                          <CalendarPlus className="h-4 w-4" />
                          Add to Calendar
                        </button>
                      )}

                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
