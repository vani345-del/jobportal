import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import dayjs, { type Dayjs } from 'dayjs';
import { getApiUrl } from '../../../../config/api';
import { getViewerTimeZone, parseUtcTimestamp } from '../../../../lib/dateTime';

interface ConsultantAvailabilityProps {
  onBack?: () => void;
}

interface AvailabilitySlot {
  start_time: string;
  end_time: string;
}

const DEFAULT_WINDOW_MINUTES = 60;
const SLOT_TIME_STEP_MINUTES = 5;

const toMinutes = (time: string): number | null => {
  const [h, m] = time.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) {
    return null;
  }
  if (h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
};

const fromMinutes = (minutes: number) => {
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
};

const addMinutes = (time: string, minutes: number) => {
  const base = toMinutes(time);
  if (base === null) {
    return null;
  }

  const total = base + minutes;
  // Disallow crossing midnight so each slot stays on one date.
  if (total <= base || total >= 24 * 60) {
    return null;
  }

  return fromMinutes(total);
};

const roundUpMinutesToStep = (minutes: number) =>
  Math.ceil(minutes / SLOT_TIME_STEP_MINUTES) * SLOT_TIME_STEP_MINUTES;

const normalizeTimeToStep = (time: string): string | null => {
  const minutes = toMinutes(time);
  if (minutes === null) {
    return null;
  }

  const rounded = roundUpMinutesToStep(minutes);
  if (rounded >= 24 * 60) {
    return null;
  }

  return fromMinutes(rounded);
};

const getWindowStart = () => dayjs().startOf('day');

const getWindowEnd = () => dayjs().add(6, 'day').endOf('day');

const getTodayDateKey = () => dayjs().format('YYYY-MM-DD');

const isWithinWeeklyWindow = (date: Dayjs) =>
  !date.isBefore(getWindowStart(), 'day') && !date.isAfter(getWindowEnd(), 'day');

const ConsultantAvailability: React.FC<ConsultantAvailabilityProps> = ({ onBack }) => {
  const [currentMonth, setCurrentMonth] = useState(dayjs().startOf('month'));
  const [selectedDate, setSelectedDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [availability, setAvailability] = useState<Record<string, AvailabilitySlot[]>>({});
  const [slotModalDate, setSlotModalDate] = useState<string | null>(null);
  const [slotModalStartTime, setSlotModalStartTime] = useState('09:00');
  const [slotModalEndTime, setSlotModalEndTime] = useState('10:00');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { getToken } = useAuth();
  const userTimeZone = useMemo(() => getViewerTimeZone('UTC'), []);

  const getMinimumStartTimeForDate = (date: string): string | null => {
    const day = dayjs(date);
    if (!isWithinWeeklyWindow(day)) {
      return null;
    }

    if (date !== getTodayDateKey()) {
      return '00:00';
    }

    const now = dayjs();
    const nowMinutes = now.hour() * 60 + now.minute();
    const hasPartialMinute = now.second() > 0 || now.millisecond() > 0;
    const effectiveNowMinutes = hasPartialMinute ? nowMinutes + 1 : nowMinutes;
    const roundedMinutes = roundUpMinutesToStep(effectiveNowMinutes);

    if (roundedMinutes >= 24 * 60) {
      return null;
    }

    return fromMinutes(roundedMinutes);
  };

  const getAvailabilityForSave = () => {
    const todayKey = getTodayDateKey();
    const sanitized: Record<string, AvailabilitySlot[]> = {};

    Object.entries(availability).forEach(([date, slots]) => {
      // Only save slots within the editable window (today + 6 days)
      if (!isWithinWeeklyWindow(dayjs(date))) return;

      const minimumStart = getMinimumStartTimeForDate(date);
      const minMinutes = minimumStart ? toMinutes(minimumStart) : null;

      sanitized[date] = slots.filter((slot) => {
        if (date !== todayKey || minMinutes === null) {
          return true;
        }

        const startMinutes = toMinutes(slot.start_time);
        if (startMinutes === null) {
          return true;
        }

        return startMinutes >= minMinutes;
      });
    });

    Object.keys(sanitized).forEach((date) => {
      if (!sanitized[date].length) {
        delete sanitized[date];
      }
    });

    return sanitized;
  };

  const sortSlotsByStart = (slots: AvailabilitySlot[]) => {
    return [...slots].sort((a, b) => {
      const aStart = toMinutes(a.start_time) ?? 0;
      const bStart = toMinutes(b.start_time) ?? 0;
      return aStart - bStart;
    });
  };

  const hasOverlappingSlots = (slots: AvailabilitySlot[]) => {
    const sorted = sortSlotsByStart(slots);

    for (let i = 1; i < sorted.length; i++) {
      const prevEnd = toMinutes(sorted[i - 1].end_time);
      const currentStart = toMinutes(sorted[i].start_time);

      if (prevEnd === null || currentStart === null) {
        return true;
      }

      if (currentStart < prevEnd) {
        return true;
      }
    }

    return false;
  };

  useEffect(() => {
    fetchAvailability();
  }, []);

  const fetchAvailability = async () => {
    try {
      setLoading(true);
      const token = await getToken();
      const response = await axios.get(getApiUrl('/api/consultations/consultant/profile'), {
        headers: { Authorization: `Bearer ${token}` },
      });

      const slots: any[] = response.data.availability || [];
      const grouped: Record<string, AvailabilitySlot[]> = {};

      slots.forEach((slot) => {
        const slotStartUtc = parseUtcTimestamp(slot.start_time);
        const slotEndUtc = parseUtcTimestamp(slot.end_time);
        if (!slotStartUtc || !slotEndUtc) {
          return;
        }

        const slotStart = slotStartUtc.tz(userTimeZone);
        const slotEnd = slotEndUtc.tz(userTimeZone);

        const dateKey = slotStart.format('YYYY-MM-DD');
        if (!grouped[dateKey]) grouped[dateKey] = [];
        grouped[dateKey].push({
          start_time: slotStart.format('HH:mm'),
          end_time: slotEnd.format('HH:mm'),
        });
      });

      Object.keys(grouped).forEach((dateKey) => {
        grouped[dateKey] = sortSlotsByStart(grouped[dateKey]);
      });

      setAvailability(grouped);
      setError(null);
    } catch (err) {
      console.error('Error fetching availability:', err);
      setError('Failed to fetch availability. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // (no forced date reset — consultants can view any date)

  const validateSlots = (slotsByDate: Record<string, AvailabilitySlot[]>) => {
    const todayKey = getTodayDateKey();

    for (const [date, slots] of Object.entries(slotsByDate)) {
      const day = dayjs(date);
      if (!day.isValid() || !isWithinWeeklyWindow(day)) {
        return 'Availability can only be set for today and the next 6 days.';
      }

      const minimumStart = getMinimumStartTimeForDate(date);
      if (!minimumStart) {
        return `No remaining slot window is available on ${day.format('MMM D')}.`;
      }

      for (const slot of sortSlotsByStart(slots)) {
        const startMinutes = toMinutes(slot.start_time);
        const endMinutes = toMinutes(slot.end_time);

        if (startMinutes === null || endMinutes === null) {
          return 'One or more slots have invalid date/time values.';
        }

        if (endMinutes <= startMinutes) {
          return 'End time must be after start time.';
        }

        const minStartMinutes = toMinutes(minimumStart);

        if (minStartMinutes !== null && date === todayKey && startMinutes < minStartMinutes) {
          return 'Consultants cannot add past time slots. Please choose an upcoming time.';
        }
      }

      if (hasOverlappingSlots(slots)) {
        return `Slots overlap on ${day.format('MMM D')}. Please adjust timings.`;
      }
    }

    return null;
  };

  const handleSave = async () => {
    const availabilityForSave = getAvailabilityForSave();
    const validationError = validateSlots(availabilityForSave);
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setSaving(true);
      const token = await getToken();

      const slotsToSave: any[] = [];
      Object.entries(availabilityForSave).forEach(([date, slots]) => {
        slots.forEach((slot) => {
          slotsToSave.push({
            start_time: dayjs(`${date}T${slot.start_time}`).toISOString(),
            end_time: dayjs(`${date}T${slot.end_time}`).toISOString(),
            time_zone: userTimeZone,
          });
        });
      });

      await axios.post(
        getApiUrl('/api/consultations/consultant/availability'),
        { slots: slotsToSave },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      // Refresh from server to keep historical slots visible in calendar view.
      await fetchAvailability();

      setError(null);
      if (onBack) onBack();
    } catch (err: any) {
      console.error('Error saving availability:', err);
      const message = err.response?.data?.message || 'Failed to save availability. Please check your data.';
      setError(Array.isArray(message) ? message[0] : message);
    } finally {
      setSaving(false);
    }
  };

  const openSlotModal = (date: string) => {
    const day = dayjs(date);
    if (!isWithinWeeklyWindow(day)) {
      setError('Cannot add availability for this date. Only today and next 6 days are allowed.');
      return;
    }

    const minimumStart = getMinimumStartTimeForDate(date);
    if (!minimumStart) {
      setError('No remaining time is available for this day.');
      return;
    }

    let suggestedStart = minimumStart;
    const existingSlots = sortSlotsByStart(availability[date] || []);
    if (existingSlots.length > 0) {
      const lastEnd = existingSlots[existingSlots.length - 1].end_time;
      const lastEndMinutes = toMinutes(lastEnd);
      const suggestedMinutes = toMinutes(suggestedStart);
      if (
        lastEndMinutes !== null &&
        suggestedMinutes !== null &&
        lastEndMinutes > suggestedMinutes
      ) {
        suggestedStart = lastEnd;
      }
    }

    const normalizedSuggestedStart = normalizeTimeToStep(suggestedStart);
    if (!normalizedSuggestedStart) {
      setError('No remaining time is available for this day.');
      return;
    }

    const suggestedStartMinutes = toMinutes(normalizedSuggestedStart);
    const defaultEnd = addMinutes(normalizedSuggestedStart, DEFAULT_WINDOW_MINUTES);
    const suggestedEnd = defaultEnd || '23:59';
    const suggestedEndMinutes = toMinutes(suggestedEnd);

    if (
      suggestedStartMinutes === null ||
      suggestedEndMinutes === null ||
      suggestedEndMinutes <= suggestedStartMinutes
    ) {
      setError('No remaining time is available for this day.');
      return;
    }

    setSlotModalDate(date);
    setSlotModalStartTime(normalizedSuggestedStart);
    setSlotModalEndTime(suggestedEnd);
    setError(null);
  };

  const closeSlotModal = () => {
    setSlotModalDate(null);
  };

  const confirmAddSlot = () => {
    if (!slotModalDate) {
      return;
    }

    const normalizedStart = normalizeTimeToStep(slotModalStartTime);
    const normalizedEnd = normalizeTimeToStep(slotModalEndTime);
    if (!normalizedStart || !normalizedEnd) {
      setError('Invalid slot time selected.');
      return;
    }

    const minimumStart = getMinimumStartTimeForDate(slotModalDate);
    const minMinutes = minimumStart ? toMinutes(minimumStart) : null;
    const startMinutes = toMinutes(normalizedStart);
    const endMinutes = toMinutes(normalizedEnd);
    const todayKey = getTodayDateKey();

    if (
      minimumStart === null ||
      minMinutes === null ||
      startMinutes === null ||
      endMinutes === null
    ) {
      setError('No remaining time is available for this day.');
      return;
    }

    if (slotModalDate === todayKey && startMinutes < minMinutes) {
      setError('Consultants cannot add past time slots. Please choose an upcoming time.');
      return;
    }

    if (endMinutes <= startMinutes) {
      setError('End time must be after start time.');
      return;
    }

    const newSlot: AvailabilitySlot = {
      start_time: normalizedStart,
      end_time: normalizedEnd,
    };

    const updatedForDay = sortSlotsByStart([
      ...(availability[slotModalDate] || []),
      newSlot,
    ]);
    if (hasOverlappingSlots(updatedForDay)) {
      setError('This slot overlaps with another slot on the same day.');
      return;
    }

    setAvailability((prev) => ({
      ...prev,
      [slotModalDate]: updatedForDay,
    }));
    setError(null);

    closeSlotModal();
  };

  const removeSlot = (date: string, index: number) => {
    setAvailability((prev) => {
      const updated = [...(prev[date] || [])];
      updated.splice(index, 1);
      if (updated.length === 0) {
        const next = { ...prev };
        delete next[date];
        return next;
      }
      return { ...prev, [date]: updated };
    });
  };

  const updateSlot = (date: string, index: number, startTime: string) => {
    const current = (availability[date] || [])[index];
    if (!current) {
      return;
    }

    updateSlotRange(date, index, startTime, current.end_time);
  };

  const updateSlotRange = (
    date: string,
    index: number,
    startTime: string,
    endTime: string,
  ) => {
    const minimumStart = getMinimumStartTimeForDate(date);
    if (!minimumStart) {
      setError('No remaining time is available for this day.');
      return;
    }

    const startMinutes = toMinutes(startTime);
    const endMinutes = toMinutes(endTime);
    const minMinutes = toMinutes(minimumStart);
    const todayKey = getTodayDateKey();

    if (
      startMinutes === null ||
      endMinutes === null ||
      minMinutes === null ||
      endMinutes <= startMinutes
    ) {
      setError('End time must be after start time.');
      return;
    }

    if (date === todayKey && startMinutes < minMinutes) {
      setError('Consultants cannot add past time slots. Please choose an upcoming time.');
      return;
    }

    setAvailability((prev) => {
      const updated = [...(prev[date] || [])];
      updated[index] = {
        ...updated[index],
        start_time: startTime,
        end_time: endTime,
      };

      const sorted = sortSlotsByStart(updated);
      if (hasOverlappingSlots(sorted)) {
        setError('Slots cannot overlap on the same day.');
        return prev;
      }

      setError(null);
      return { ...prev, [date]: sorted };
    });
  };

  // Auto-sync mini calendar month when selected date is in a different month
  useEffect(() => {
    const sel = dayjs(selectedDate);
    if (!sel.isSame(currentMonth, 'month')) {
      setCurrentMonth(sel.startOf('month'));
    }
  }, [selectedDate]);

  const daysInMonth = currentMonth.daysInMonth();
  const startDay = currentMonth.day();
  const calendarDays: Array<Dayjs | null> = [];
  for (let i = 0; i < startDay; i++) calendarDays.push(null);
  for (let i = 1; i <= daysInMonth; i++) calendarDays.push(currentMonth.date(i));

  const weekRange = useMemo(() => {
    const weekStart = dayjs(selectedDate).startOf('week');
    return [...Array(7)].map((_, i) => weekStart.add(i, 'day'));
  }, [selectedDate]);

  const modalMinimumStartTime = slotModalDate
    ? getMinimumStartTimeForDate(slotModalDate)
    : null;

  if (loading) {
    return (
      <div className="bg-white rounded-[1.5rem] shadow-sm p-12 border border-gray-100 flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-12 h-12 text-[#0BA376] animate-spin mb-4" />
        <p className="text-gray-500 font-medium">Loading your availability...</p>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-[1.5rem] shadow-sm p-6 border border-gray-100 flex flex-col lg:flex-row gap-8">
      <div className="w-full lg:w-[280px] shrink-0">
        <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100">
          <div className="flex justify-between items-center mb-5">
            <span className="text-[#1E1E4B] font-bold text-base">{currentMonth.format('MMMM YYYY')}</span>
            <div className="flex gap-2 text-gray-400">
              <ChevronLeft
                size={18}
                className="cursor-pointer hover:text-gray-600"
                onClick={() => setCurrentMonth((prev) => prev.subtract(1, 'month'))}
              />
              <ChevronRight
                size={18}
                className="text-gray-800 cursor-pointer hover:text-gray-600"
                onClick={() => setCurrentMonth((prev) => prev.add(1, 'month'))}
              />
            </div>
          </div>

          <div className="grid grid-cols-7 gap-y-2 gap-x-1 text-center text-[11px]">
            {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((day) => (
              <div key={day} className="font-bold text-gray-400 mb-1">{day}</div>
            ))}

            {calendarDays.map((date, i) => {
              if (!date) return <div key={`empty-${i}`} className="p-1"></div>;

              const dateStr = date.format('YYYY-MM-DD');
              const isSelected = selectedDate === dateStr;
              const hasSlots = availability[dateStr]?.length > 0;
              const isEditable = isWithinWeeklyWindow(date);

              return (
                <div key={dateStr} className="flex justify-center items-center">
                  <div
                    onClick={() => setSelectedDate(dateStr)}
                    className={`
                    w-8 h-8 flex items-center justify-center rounded-full text-xs font-semibold transition-all cursor-pointer
                    ${isSelected ? 'bg-[#0BA376] text-white shadow-md scale-110' : ''}
                    ${!isSelected && isEditable ? 'text-[#2A2B3A] hover:bg-gray-200' : ''}
                    ${!isSelected && !isEditable ? 'text-gray-400 hover:bg-gray-100 opacity-70' : ''}
                    ${hasSlots && !isSelected ? 'border-b-2 border-[#1E1E4B] rounded-none' : ''}
                  `}
                  >
                    {date.date()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-6 space-y-3">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <div className="w-3 h-3 bg-[#0BA376] rounded-full"></div>
            <span>Selected Day</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <div className="w-3 h-3 border-b-2 border-[#1E1E4B]"></div>
            <span>Days with set availability</span>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-8 gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#1E1E4B] leading-tight mb-1">Weekly Overview</h2>
            <p className="text-[#4B5563] text-xs font-medium">
              {weekRange[0].format('MMM D')} - {weekRange[6].format('MMM D, YYYY')}
            </p>
            <p className="text-[#6B7280] text-[11px] mt-1 font-medium">
              Times are shown in {userTimeZone} and saved in UTC.
            </p>
            <p className="text-[#6B7280] text-[11px] mt-1 font-medium">
              Set availability windows (for example 09:00-12:00). User slots are auto-divided by each service duration + buffer.
            </p>
          </div>
          <div className="flex items-center gap-4">
            {error && (
              <div className="flex items-center gap-1.5 text-red-500 text-xs font-bold">
                <AlertCircle size={14} />
                {error}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 space-y-1">
          {weekRange.map((date, idx) => {
            const dateStr = date.format('YYYY-MM-DD');
            const isSelected = selectedDate === dateStr;
            const slots = availability[dateStr] || [];
            const isEditable = isWithinWeeklyWindow(date);

            return (
              <TimelineRow
                key={dateStr}
                dayName={date.format('ddd')}
                date={date.date()}
                isHighlighted={isSelected}
                isLast={idx === 6}
              >
                <div className="flex flex-col w-full gap-3">
                  {slots.length > 0 ? (
                    <div className="flex flex-wrap gap-3">
                      {slots.map((slot, sIdx) =>
                        isEditable ? (
                          <div
                            key={sIdx}
                            className="flex items-center bg-[#0BA376] text-white px-3 py-1.5 rounded-lg gap-2 text-[11px] font-bold shadow-sm"
                          >
                            <input
                              type="time"
                              value={slot.start_time}
                              onChange={(e) => updateSlot(dateStr, sIdx, e.target.value)}
                              min={getMinimumStartTimeForDate(dateStr) || undefined}
                              step={SLOT_TIME_STEP_MINUTES * 60}
                              className="bg-transparent border-none text-white focus:outline-none cursor-pointer [color-scheme:dark]"
                            />
                            <span>-</span>
                            <input
                              type="time"
                              value={slot.end_time}
                              onChange={(e) =>
                                updateSlotRange(
                                  dateStr,
                                  sIdx,
                                  slot.start_time,
                                  e.target.value,
                                )
                              }
                              step={SLOT_TIME_STEP_MINUTES * 60}
                              className="bg-transparent border-none text-white focus:outline-none cursor-pointer [color-scheme:dark]"
                            />
                            <button
                              onClick={() => removeSlot(dateStr, sIdx)}
                              className="ml-1 hover:text-red-200 transition-colors"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ) : (
                          <div
                            key={sIdx}
                            className="flex items-center bg-gray-400 text-white px-3 py-1.5 rounded-lg gap-1.5 text-[11px] font-bold"
                          >
                            <span>{slot.start_time}</span>
                            <span>-</span>
                            <span>{slot.end_time}</span>
                          </div>
                        )
                      )}
                      {isEditable && (
                        <button
                          onClick={() => openSlotModal(dateStr)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-gray-400 border-2 border-dashed border-gray-200 hover:bg-white hover:text-gray-600 transition-colors"
                        >
                          <Plus size={14} />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="w-full flex items-center justify-between text-gray-500 text-xs py-1">
                      <span>No availability set</span>
                      {isEditable && (
                        <button
                          onClick={() => openSlotModal(dateStr)}
                          className="font-bold text-[#1E1E4B] underline decoration-1 underline-offset-4 hover:text-[#0BA376]"
                        >
                          + Add Slots
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </TimelineRow>
            );
          })}
        </div>

        <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex gap-8">
            <div>
              <p className="text-[9px] font-bold text-gray-400 tracking-widest mb-0.5 uppercase">Daily Focus</p>
              <p className="text-2xl font-bold text-[#0BA376]">{availability[selectedDate]?.length || 0} Slots</p>
            </div>
            <div className="w-px bg-gray-100 h-8 self-center"></div>
            <div>
              <p className="text-[9px] font-bold text-gray-400 tracking-widest mb-0.5 uppercase">Total Days</p>
              <p className="text-2xl font-bold text-[#0BA376]">{Object.keys(availability).length}</p>
            </div>
          </div>

          <div className="flex gap-3 w-full md:w-auto">
            <button
              onClick={onBack}
              disabled={saving}
              className="flex-1 md:flex-none px-6 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-bold text-sm hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 md:flex-none px-8 py-2.5 rounded-xl bg-[#2B2B7A] text-white font-bold text-sm hover:bg-opacity-90 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Availability'
              )}
            </button>
          </div>
        </div>
      </div>
      </div>

      {slotModalDate ? (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-gray-100 shadow-2xl">
            <div className="px-5 py-4 border-b border-gray-100">
              <h3 className="text-lg font-bold text-[#1E1E4B]">Add Availability Slot</h3>
              <p className="text-xs text-gray-500 mt-1">
                {dayjs(slotModalDate).format('ddd, MMM D, YYYY')} in {userTimeZone}
              </p>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">
                  Availability Start
                </label>
                <input
                  type="time"
                  value={slotModalStartTime}
                  onChange={(e) => setSlotModalStartTime(e.target.value)}
                  min={modalMinimumStartTime || undefined}
                  step={SLOT_TIME_STEP_MINUTES * 60}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-semibold text-[#1E1E4B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">
                  Availability End
                </label>
                <input
                  type="time"
                  value={slotModalEndTime}
                  onChange={(e) => setSlotModalEndTime(e.target.value)}
                  step={SLOT_TIME_STEP_MINUTES * 60}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-semibold text-[#1E1E4B]"
                />
              </div>

              <div className="rounded-xl bg-[#F5F7FA] border border-gray-100 px-3.5 py-3 text-xs text-gray-600">
                <p>
                  Example: Set 09:00-12:00 as one availability window.
                </p>
                <p className="mt-1">
                  Users will see divided booking slots based on service duration + buffer.
                </p>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
              <button
                onClick={closeSlotModal}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmAddSlot}
                className="px-5 py-2 rounded-lg bg-[#0BA376] text-white text-sm font-bold hover:bg-[#099267]"
              >
                Add Slot
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};

const TimelineRow = ({ dayName, date, children, isHighlighted, isLast }: any) => {
  return (
    <div className="flex relative">
      <div className="w-[60px] shrink-0 relative flex flex-col items-center">
        {!isLast && <div className="absolute top-10 bottom-[-10px] left-1/2 w-px bg-gray-100 -translate-x-1/2 z-0"></div>}
        <div className="relative z-10 py-1 flex flex-col items-center">
          <span className={`text-[9px] font-bold ${isHighlighted ? 'text-[#2B2B7A]' : 'text-gray-400'} uppercase tracking-wider`}>
            {dayName}
          </span>
          <div
            className={`
            mt-0.5 flex items-center justify-center font-bold text-xs transition-all
            ${isHighlighted ? 'w-8 h-8 bg-[#2B2B7A] text-white rounded-lg shadow-md' : 'w-7 h-7 bg-gray-100 text-[#1E1E4B] rounded-lg'}
          `}
          >
            {date}
          </div>
        </div>
      </div>

      <div className="flex-1 pb-4 pl-2">
        <div
          className={`
          min-h-[3.5rem] flex items-center p-3 rounded-xl transition-all
          ${isHighlighted ? 'bg-indigo-50/50 border-l-4 border-[#2B2B7A] shadow-sm' : 'bg-white border border-gray-100 hover:border-gray-200'}
        `}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

export default ConsultantAvailability;
