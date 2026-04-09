import { useState } from 'react';
import { Calendar, ChevronDown, Download } from 'lucide-react';

interface AddToCalendarProps {
  title: string;
  description: string;
  location: string;
  startTime: Date | string;
  endTime: Date | string;
}

export default function AddToCalendar({ title, description, location, startTime, endTime }: AddToCalendarProps) {
  const [isOpen, setIsOpen] = useState(false);

  const start = new Date(startTime);
  const end = new Date(endTime);

  // Formats date to YYYYMMDDTHHMMSSZ
  const formatDateForUrl = (date: Date) => {
    return date.toISOString().replace(/-|:|\.\d\d\d/g, '');
  };

  const startStr = formatDateForUrl(start);
  const endStr = formatDateForUrl(end);

  const googleCalendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${startStr}/${endStr}&details=${encodeURIComponent(description)}&location=${encodeURIComponent(location)}`;
  
  const outlookCalendarUrl = `https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&startdt=${start.toISOString()}&enddt=${end.toISOString()}&subject=${encodeURIComponent(title)}&body=${encodeURIComponent(description)}&location=${encodeURIComponent(location)}`;

  const office365CalendarUrl = `https://outlook.office.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&startdt=${start.toISOString()}&enddt=${end.toISOString()}&subject=${encodeURIComponent(title)}&body=${encodeURIComponent(description)}&location=${encodeURIComponent(location)}`;

  const generateIcsFile = () => {
    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CareerPanda//Consultation//EN',
      'BEGIN:VEVENT',
      `DTSTART:${startStr}`,
      `DTEND:${endStr}`,
      `SUMMARY:${title}`,
      `DESCRIPTION:${description.replace(/\n/g, '\\n')}`,
      `LOCATION:${location}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.download = `consultation_${startStr}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block text-left">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center justify-center gap-2 bg-white border border-[#E5E7EB] hover:bg-gray-50 text-gray-700 font-bold py-2.5 px-4 rounded-xl shadow-sm text-sm transition-all"
      >
        <Calendar size={18} className="text-[#00A859]" />
        Add to Calendar
        <ChevronDown size={16} className={`text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-10 mt-2 w-56 rounded-xl bg-white shadow-lg border border-gray-100 ring-1 ring-black ring-opacity-5 focus:outline-none overflow-hidden">
          <div className="py-1">
            <a
              href={googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIsOpen(false)}
              className="group flex items-center px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 hover:text-[#00A859]"
            >
              Google Calendar
            </a>
            <a
              href={outlookCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIsOpen(false)}
              className="group flex items-center px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 hover:text-[#00A859]"
            >
              Outlook
            </a>
            <a
              href={office365CalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIsOpen(false)}
              className="group flex items-center px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 hover:text-[#00A859]"
            >
              Office 365
            </a>
            <div className="border-t border-gray-100 my-1"></div>
            <button
              onClick={generateIcsFile}
              className="w-full text-left flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 hover:text-[#00A859]"
            >
              <Download size={14} className="text-gray-400 group-hover:text-[#00A859]" />
              Download .ics file
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
