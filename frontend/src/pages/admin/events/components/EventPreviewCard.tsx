import { Calendar, Clock3, UserRound } from 'lucide-react';
import type { AdminEventCategory, AdminEventHost } from '../../../../types/event';

interface EventPreviewCardProps {
  coverImage?: string | null;
  eventName: string;
  description: string;
  categories: AdminEventCategory[];
  isFree: boolean;
  paymentAmount?: number | null;
  startDate: string;
  startTime: string;
  timezone: string;
  primaryHost?: AdminEventHost | null;
}

export default function EventPreviewCard({
  coverImage,
  eventName,
  description,
  categories,
  isFree,
  paymentAmount,
  startDate,
  startTime,
  timezone,
  primaryHost,
}: EventPreviewCardProps) {
  const title = eventName.trim() || 'Your event title';
  const trimmedDescription = description.replace(/<[^>]+>/g, '').trim();
  const previewDescription = trimmedDescription || 'Event description preview appears here.';

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="h-44 bg-gray-100">
        {coverImage ? (
          <img src={coverImage} alt="Event cover" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm font-medium">
            Live Cover Preview
          </div>
        )}
      </div>

      <div className="p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {categories.length ? (
            categories.slice(0, 2).map((category) => (
              <span
                key={category.id}
                className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide"
              >
                {category.category}
              </span>
            ))
          ) : (
            <span className="inline-flex items-center rounded-full bg-slate-100 text-slate-500 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide">
              Category
            </span>
          )}
        </div>

        <div>
          <h3 className="text-xl font-bold text-gray-900 leading-tight">{title}</h3>
          <p className="text-sm text-gray-500 mt-2 line-clamp-3">{previewDescription}</p>
        </div>

        <div className="grid grid-cols-1 gap-2 text-xs text-gray-600">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
            <span>{startDate || 'Start date'}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock3 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{startTime || 'Start time'} {timezone ? `(${timezone})` : ''}</span>
          </div>
          <div className="flex items-center gap-2">
            <UserRound className="w-3.5 h-3.5 text-emerald-600" />
            <span>{primaryHost?.name?.trim() || 'Primary host'}</span>
          </div>
        </div>

        <div className="pt-1 border-t border-gray-100 flex items-end justify-between">
          <div>
            <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wide">Starting at</p>
            <p className="text-xl font-black text-[#008459]">
              {isFree ? 'Free' : `$${Number(paymentAmount || 0).toFixed(2)}`}
            </p>
          </div>
          <div className="text-[11px] text-gray-400">Live card preview</div>
        </div>
      </div>
    </div>
  );
}
