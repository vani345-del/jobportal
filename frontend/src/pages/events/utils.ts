import { formatUtcToLocal, parseUtcTimestamp } from '../../lib/dateTime';

export const EVENT_IMAGE_PLACEHOLDER =
  'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80';

export function buildEventUtcIso(startDate?: string, startTime?: string): string {
  const normalizedDate = String(startDate || '').trim().slice(0, 10);
  const rawTime = String(startTime || '').trim();

  if (!normalizedDate) {
    return '';
  }

  const normalizedTime = /^\d{2}:\d{2}$/.test(rawTime)
    ? `${rawTime}:00`
    : /^\d{2}:\d{2}:\d{2}$/.test(rawTime)
      ? rawTime
      : '00:00:00';

  return `${normalizedDate}T${normalizedTime}Z`;
}

export function formatEventDateLabel(startDate?: string, startTime?: string): string {
  return formatUtcToLocal(buildEventUtcIso(startDate, startTime), {
    format: 'ddd, MMM D, YYYY',
    fallback: String(startDate || 'TBA'),
  });
}

export function formatEventTimeRangeLabel(
  startDate?: string,
  startTime?: string,
  durationMin = 60,
  timezone = 'UTC',
): string {
  const startIso = buildEventUtcIso(startDate, startTime);
  const parsedStart = parseUtcTimestamp(startIso);

  if (!parsedStart) {
    return 'Time TBA';
  }

  const duration = Number.isFinite(durationMin) && durationMin > 0 ? durationMin : 60;
  const endIso = new Date(parsedStart.valueOf() + duration * 60 * 1000).toISOString();

  const startLabel = formatUtcToLocal(startIso, {
    timeZone: timezone,
    format: 'hh:mm A',
    fallback: '',
  });
  const endLabel = formatUtcToLocal(endIso, {
    timeZone: timezone,
    format: 'hh:mm A',
    fallback: '',
  });

  if (!startLabel || !endLabel) {
    return 'Time TBA';
  }

  return `${startLabel} - ${endLabel} (${timezone || 'UTC'})`;
}

export function formatEventPriceLabel(isFree: boolean, paymentAmount?: number): string {
  if (isFree) {
    return 'Free';
  }

  return `$${Number(paymentAmount || 0).toFixed(2)}`;
}

export function getSeatsMetaLabel(
  capacity?: number | null,
  totalRegistered?: number,
): string {
  const registered = Number(totalRegistered || 0);

  if (!capacity || capacity <= 0) {
    return `${registered} registered`;
  }

  const seatsLeft = Math.max(0, capacity - registered);
  return `${seatsLeft} seats left`;
}

export function getClosedReasonLabel(reason?: string | null): string {
  const normalized = String(reason || '').trim().toLowerCase();

  if (!normalized) {
    return 'Registration currently closed.';
  }

  if (normalized === 'capacity_reached') {
    return 'This event is fully booked.';
  }

  if (normalized === 'registration_deadline_passed' || normalized === 'registration_end_passed') {
    return 'Registration period has ended.';
  }

  if (normalized === 'admin_closed') {
    return 'Registration has been closed by the organizer.';
  }

  if (normalized === 'draft') {
    return 'This event is not open for registration yet.';
  }

  if (normalized === 'event_started') {
    return 'This event has already started, so booking is closed.';
  }

  if (normalized === 'event_ended') {
    return 'This event has ended, so booking is closed.';
  }

  return 'Registration currently closed.';
}

export function getErrorMessage(error: unknown, fallback: string): string {
  const axiosError = error as {
    response?: {
      data?: {
        message?: string | string[];
      };
    };
    message?: string;
  };

  const message = axiosError?.response?.data?.message;

  if (Array.isArray(message) && message.length > 0) {
    return String(message[0]);
  }

  if (typeof message === 'string' && message.trim()) {
    return message;
  }

  if (typeof axiosError?.message === 'string' && axiosError.message.trim()) {
    return axiosError.message;
  }

  return fallback;
}
