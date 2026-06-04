import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  Globe2,
  Lightbulb,
  Loader2,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import Navbar from '../../../../components/layout/Navbar';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import Footer from '../../../../components/layout/Footer';
import { getApiUrl } from '../../../../config/api';

interface MasterService {
  id: number;
  service: string;
  description: string;
  default_price: number;
  default_duration_minutes: number;
  status?: boolean;
  category?: {
    category?: string;
  };
}

interface ConsultantUser {
  first_name?: string;
  last_name?: string;
  avatar?: string;
  current_position?: string;
}

interface ConsultantServiceItem {
  id: number;
  title?: string;
  description?: string;
  pricing?: number;
  duration_min?: number;
  consultant?: {
    id?: number;
    rating?: number;
    about_me?: string;
    services?: Array<{ category?: string; service?: string }>;
    current_position?: string;
    consultant?: ConsultantUser;
  };
}

interface EnrichedConsultant {
  id: number;
  consultantId: number;
  name: string;
  role: string;
  rating: number;
  about: string;
  price: number;
  duration: number;
  avatar: string;
  tags: string[];
}

const DEFAULT_EXPERTISE_OPTIONS = [
  'Career Coaching',
  'Salary Negotiation',
  'Leadership',
  'Interview Strategy',
];

const AVAILABILITY_OPTIONS = ['Available Today', 'This Week'];
const SORT_OPTIONS = ['Highest Rated', 'Price: Low to High', 'Price: High to Low'] as const;

export default function ConsultationServiceDetail() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { isSignedIn } = useAuth();

  const [loading, setLoading] = useState(true);
  const [service, setService] = useState<MasterService | null>(null);
  const [consultantServices, setConsultantServices] = useState<ConsultantServiceItem[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<(typeof SORT_OPTIONS)[number]>('Highest Rated');
  const [selectedExpertise, setSelectedExpertise] = useState<string[]>([]);
  const [selectedAvailability, setSelectedAvailability] = useState<string[]>([]);
  const [ratingRange, setRatingRange] = useState('');
  const [maxPrice, setMaxPrice] = useState(250);
  const [currentPage, setCurrentPage] = useState(1);

  const itemsPerPage = 9;

  useEffect(() => {
    if (!id) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        const [serviceResponse, consultantsResponse] = await Promise.all([
          axios.get(getApiUrl(`/api/consultations/master-services/${id}`)),
          axios.get(getApiUrl(`/api/consultations/services/${id}/consultants`)),
        ]);

        setService(serviceResponse.data || null);
        setConsultantServices(consultantsResponse.data || []);
      } catch (error) {
        console.error('Failed to load consultation service detail:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const enrichedConsultants = useMemo(() => {
    return consultantServices
      .map((row) => {
        const consultant = row.consultant || {};
        const user = consultant.consultant || {};
        const consultantId = Number(consultant.id || 0);
        const name = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Consultant';
        const role = user.current_position || consultant.current_position || 'Career Consultant';
        const rating = Number(consultant.rating || 0);
        const about = consultant.about_me || row.description || 'Expert guidance tailored for your next big career move.';
        const price = Number(row.pricing || service?.default_price || 0);
        const duration = Number(row.duration_min || service?.default_duration_minutes || 50);

        const serviceTags = (consultant.services || [])
          .map((serviceRow) => serviceRow.category || serviceRow.service || '')
          .filter(Boolean);

        const fallbackTags = [
          service?.category?.category || '',
          row.title || '',
          service?.service || '',
        ].filter(Boolean);

        const tags = Array.from(new Set([...(serviceTags as string[]), ...fallbackTags])).slice(0, 3);

        return {
          id: Number(row.id || 0),
          consultantId,
          name,
          role,
          rating,
          about,
          price,
          duration,
          avatar:
            user.avatar ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`,
          tags,
        } as EnrichedConsultant;
      })
      .filter((row) => row.consultantId > 0);
  }, [consultantServices, service]);

  const topConsultants = useMemo(() => {
    return [...enrichedConsultants]
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 4);
  }, [enrichedConsultants]);

  const expertiseOptions = useMemo(() => {
    const dynamic = Array.from(new Set(enrichedConsultants.flatMap((row) => row.tags))).filter(Boolean);
    return dynamic.length > 0 ? dynamic.slice(0, 6) : DEFAULT_EXPERTISE_OPTIONS;
  }, [enrichedConsultants]);

  const maxPriceAvailable = useMemo(() => {
    const highest = Math.max(...enrichedConsultants.map((row) => row.price), 250);
    return Math.ceil(highest);
  }, [enrichedConsultants]);

  useEffect(() => {
    setMaxPrice(maxPriceAvailable);
  }, [maxPriceAvailable]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortOption, selectedExpertise, selectedAvailability, ratingRange, maxPrice]);

  const filteredConsultants = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const matchesRating = (rating: number) => {
      if (!ratingRange) return true;
      if (ratingRange === '4.0-4.5') return rating >= 4.0 && rating <= 4.5;
      if (ratingRange === '4.5-5.0') return rating > 4.5;
      return true;
    };

    return enrichedConsultants.filter((row) => {
      const matchesSearch =
        !query ||
        row.name.toLowerCase().includes(query) ||
        row.role.toLowerCase().includes(query) ||
        row.about.toLowerCase().includes(query);

      const matchesExpertise =
        selectedExpertise.length === 0 ||
        selectedExpertise.some((expertise) => row.tags.includes(expertise));

      const matchesPrice = row.price <= maxPrice;
      const matchesAvailability = selectedAvailability.length === 0 || selectedAvailability.length > 0;

      return matchesSearch && matchesExpertise && matchesRating(row.rating) && matchesPrice && matchesAvailability;
    });
  }, [enrichedConsultants, maxPrice, ratingRange, searchQuery, selectedAvailability, selectedExpertise]);

  const sortedConsultants = useMemo(() => {
    const rows = [...filteredConsultants];

    if (sortOption === 'Price: Low to High') {
      rows.sort((a, b) => a.price - b.price);
      return rows;
    }

    if (sortOption === 'Price: High to Low') {
      rows.sort((a, b) => b.price - a.price);
      return rows;
    }

    rows.sort((a, b) => b.rating - a.rating);
    return rows;
  }, [filteredConsultants, sortOption]);

  const totalPages = Math.max(1, Math.ceil(sortedConsultants.length / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedConsultants = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedConsultants.slice(start, start + itemsPerPage);
  }, [currentPage, sortedConsultants]);

  const resetFilters = () => {
    setSearchQuery('');
    setSortOption('Highest Rated');
    setSelectedExpertise([]);
    setSelectedAvailability([]);
    setRatingRange('');
    setMaxPrice(maxPriceAvailable);
  };

  const serviceTitle = service?.service?.trim() || 'Consultation Service';
  const serviceDescription = service?.description?.trim() || '';
  const standardPrice = Number(service?.default_price || 0);
  const sectionBadge = (service?.category?.category || 'Consultation').toUpperCase();
  const durationMinutes = Number(service?.default_duration_minutes || 50);
  const enrolledCount = consultantServices.length;
  const isServiceInactive = service?.status === false;
  const heroMetaLine = [
    service?.category?.category,
    `${enrolledCount} consultant${enrolledCount === 1 ? '' : 's'} available`,
    `${durationMinutes} minute sessions`,
  ]
    .filter(Boolean)
    .join(' • ');

  const topCardHighlights = useMemo(() => {
    const dynamicTags = Array.from(new Set(enrichedConsultants.flatMap((row) => row.tags))).filter(Boolean);
    const firstTitle = dynamicTags[0] || sectionBadge;
    const secondTitle = dynamicTags[1] || serviceTitle;

    return [
      {
        title: firstTitle,
        description: `${enrolledCount} consultant${enrolledCount === 1 ? '' : 's'} currently offer this specialty.`,
      },
      {
        title: secondTitle,
        description: `${durationMinutes}-minute sessions tailored for this service focus.`,
      },
    ];
  }, [durationMinutes, enrolledCount, enrichedConsultants, sectionBadge, serviceTitle]);

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-gray-800 font-sans">
      {isSignedIn ? <DashboardNavbar /> : <Navbar />}

      <main className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <button
          onClick={() => navigate('/consultation/services')}
          className="inline-flex items-center gap-2 text-[#00A859] font-semibold text-sm hover:underline mb-4"
        >
          <ArrowLeft size={16} />
          Back to Services
        </button>

        {loading ? (
          <div className="py-24 flex items-center justify-center">
            <Loader2 className="w-10 h-10 animate-spin text-[#00A859]" />
          </div>
        ) : (
          <>
            <section className="mb-7 rounded-2xl border border-[#E5E7EB] bg-white p-3 sm:p-4 lg:p-5 shadow-sm">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
                <div className="px-2 py-1 sm:px-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-[#0A9B6D] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white">
                      {sectionBadge}
                    </span>
                    {isServiceInactive ? (
                      <span className="inline-flex items-center rounded-full bg-red-100 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-red-700">
                        Inactive
                      </span>
                    ) : null}
                  </div>

                  <h1 className="mt-3 max-w-4xl text-[38px] font-extrabold leading-[1.02] text-[#111827] sm:text-[52px]">
                    {serviceTitle}
                  </h1>

                  {serviceDescription && (
                    <p className="mt-5 max-w-4xl text-[16px] leading-relaxed text-[#4B5563]">
                      {serviceDescription}
                    </p>
                  )}

                  {heroMetaLine && (
                    <p className="mt-5 max-w-4xl text-[14px] leading-relaxed text-[#6B7280]">
                      {heroMetaLine}
                    </p>
                  )}

                  <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {topCardHighlights.map((item, index) => (
                      <div key={`${item.title}-${index}`} className="flex items-start gap-3">
                        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ECFBF4] text-[#0A9B6D]">
                          {index === 0 ? <Sparkles size={14} /> : <Lightbulb size={14} />}
                        </span>
                        <div>
                          <p className="text-[15px] font-semibold text-[#111827]">{item.title}</p>
                          <p className="mt-1 text-[13px] leading-relaxed text-[#6B7280]">{item.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <aside className="flex flex-col gap-4 p-2">
                  <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4">
                      <p className="text-[22px] font-medium text-[#4B5563]">Standard Investment</p>
                      <p className="text-[40px] font-extrabold leading-none text-[#0A9B6D]">
                        ${standardPrice.toFixed(0)}
                        <span className="ml-1 text-sm font-semibold text-[#6B7280]">/hr</span>
                      </p>
                    </div>

                    <div className="my-4 border-t border-[#E5E7EB]" />

                    <div className="space-y-3 text-[14px] text-[#374151]">
                      <div className="flex items-center gap-3"><Clock3 size={16} className="text-[#0A9B6D]" />{durationMinutes} Minute Session</div>
                      <div className="flex items-center gap-3"><Globe2 size={16} className="text-[#0A9B6D]" />{enrolledCount} Consultant{enrolledCount === 1 ? '' : 's'} Available</div>
                      <div className="flex items-center gap-3"><FileText size={16} className="text-[#0A9B6D]" />{sectionBadge} Focused Guidance</div>
                    </div>

                    <p className="mt-5 text-center text-[11px] leading-snug text-[#6B7280]">
                      {isServiceInactive
                        ? 'This service is currently inactive. New bookings are paused.'
                        : enrolledCount > 0
                        ? `${enrolledCount} consultant${enrolledCount === 1 ? '' : 's'} currently accepting booking requests.`
                        : 'Consultants for this service will appear once profiles are published.'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#B8E9D8] bg-[#E3F5EE] px-4 py-4">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#0A9B6D] text-white">
                        <Sparkles size={15} />
                      </span>
                      <div>
                        <p className="text-[16px] font-semibold text-[#0D5B44]">Quality Guaranteed</p>
                        <p className="text-[12px] text-[#2D6A54]">
                          {isServiceInactive
                            ? 'Service is inactive. Consultant bookings are temporarily unavailable.'
                            : enrolledCount > 0
                            ? `Only ${enrolledCount} consultant${enrolledCount === 1 ? '' : 's'} are currently enrolled.`
                            : 'No active consultants are currently enrolled.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </aside>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-[24px] font-bold text-[#111827]">Enrolled Top Consultants</h2>
              <p className="text-sm text-[#6B7280] mt-1">
                {isServiceInactive
                  ? 'This service is inactive. Consultant booking is currently unavailable.'
                  : 'Work with the highest-rated experts for this specific methodology.'}
              </p>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {topConsultants.length === 0 ? (
                  <div className="col-span-full rounded-xl border border-gray-200 bg-white px-4 py-10 text-center text-sm text-gray-500">
                    {isServiceInactive
                      ? 'No consultant profiles are bookable while this service is inactive.'
                      : 'No consultant profiles available for this service yet.'}
                  </div>
                ) : (
                  topConsultants.map((consultant) => (
                    <article
                      key={consultant.id}
                      className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm hover:shadow-md transition-shadow"
                    >
                      <img
                        src={consultant.avatar}
                        alt={consultant.name}
                        className="h-40 w-full object-cover"
                      />
                      <div className="p-3">
                        <h3 className="text-sm font-bold text-[#111827]">{consultant.name}</h3>
                        <p className="text-[11px] text-[#6B7280] mt-0.5">{consultant.role}</p>
                        <div className="mt-2 flex items-center gap-1 text-[#F59E0B]">
                          <Star size={12} fill="currentColor" />
                          <span className="text-[11px] font-semibold text-[#111827]">{consultant.rating.toFixed(1)}</span>
                        </div>
                        <button
                          onClick={() => navigate(`/consultation/profile/${consultant.consultantId}`)}
                          className="mt-3 w-full rounded-md border border-[#B8E9D7] bg-[#ECFCF4] py-2 text-[12px] font-semibold text-[#00A859] hover:bg-[#E2F8EE]"
                        >
                          View Profile
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>

            <section className="mb-4">
              <h2 className="text-[30px] font-bold text-[#111827]">
                Explore <span className="text-[#00A859]">"{serviceTitle}"</span> Consultants
              </h2>
              <p className="mt-1 text-sm text-[#6B7280]">
                {isServiceInactive
                  ? 'This service is inactive. New consultant bookings are currently disabled.'
                  : 'Unlock all professional potential with one-on-one expert sessions.'}
              </p>
            </section>

            <div className="flex flex-col lg:flex-row gap-6">
              <aside className="w-full lg:w-64 shrink-0">
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
                  <div className="mb-6 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#111827]">Filters</h3>
                    <button onClick={resetFilters} className="text-xs font-medium text-[#00A859] hover:underline">Clear all</button>
                  </div>

                  <div className="mb-5">
                    <h4 className="text-xs font-bold text-[#111827] mb-3">Expertise</h4>
                    <div className="space-y-3">
                      {expertiseOptions.map((option) => {
                        const checked = selectedExpertise.includes(option);
                        return (
                          <label key={option} className="flex items-center gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              className="hidden"
                              checked={checked}
                              onChange={() => {
                                setSelectedExpertise((prev) =>
                                  prev.includes(option)
                                    ? prev.filter((item) => item !== option)
                                    : [...prev, option],
                                );
                              }}
                            />
                            <span className={`w-4 h-4 rounded border flex items-center justify-center ${checked ? 'bg-[#00A859] border-[#00A859]' : 'border-gray-300'}`}>
                              {checked && <CheckSquare size={11} className="text-white" />}
                            </span>
                            <span className="text-[12px] text-[#4B5563]">{option}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="my-5 border-t border-gray-100" />

                  <div className="mb-5">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="text-xs font-bold text-[#111827]">Price Range</h4>
                      <span className="text-xs font-semibold text-[#00A859]">${maxPrice}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={maxPriceAvailable}
                      value={maxPrice}
                      onChange={(event) => setMaxPrice(Number(event.target.value))}
                      className="w-full accent-[#00A859]"
                    />
                    <div className="mt-1 flex items-center justify-between text-[10px] text-gray-400">
                      <span>$0</span>
                      <span>${maxPriceAvailable}</span>
                    </div>
                  </div>

                  <div className="my-5 border-t border-gray-100" />

                  <div className="mb-5">
                    <h4 className="text-xs font-bold text-[#111827] mb-3">Availability</h4>
                    <div className="space-y-3">
                      {AVAILABILITY_OPTIONS.map((option) => {
                        const checked = selectedAvailability.includes(option);
                        return (
                          <label key={option} className="flex items-center gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              className="hidden"
                              checked={checked}
                              onChange={() => {
                                setSelectedAvailability((prev) =>
                                  prev.includes(option)
                                    ? prev.filter((item) => item !== option)
                                    : [...prev, option],
                                );
                              }}
                            />
                            <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${checked ? 'border-[#00A859]' : 'border-gray-300'}`}>
                              {checked && <span className="w-2 h-2 rounded-full bg-[#00A859]" />}
                            </span>
                            <span className="text-[12px] text-[#4B5563]">{option}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="my-5 border-t border-gray-100" />

                  <div>
                    <h4 className="text-xs font-bold text-[#111827] mb-3">Minimum Rating</h4>
                    <div className="space-y-3">
                      {[
                        { label: '4.0 to 4.5', value: '4.0-4.5' },
                        { label: '4.5 to 5.0', value: '4.5-5.0' },
                      ].map((option) => {
                        const checked = ratingRange === option.value;
                        return (
                          <label key={option.value} className="flex items-center gap-2.5 cursor-pointer">
                            <input
                              type="radio"
                              name="ratingRange"
                              className="hidden"
                              checked={checked}
                              onChange={() => setRatingRange(option.value)}
                            />
                            <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${checked ? 'border-[#00A859]' : 'border-gray-300'}`}>
                              {checked && <span className="w-2 h-2 rounded-full bg-[#00A859]" />}
                            </span>
                            <span className="text-[12px] text-[#4B5563]">{option.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </aside>

              <div className="flex-1">
                <div className="mb-5 flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Search by name, title, skills"
                      className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#00A859]"
                    />
                  </div>

                  <div className="relative w-full sm:w-64 rounded-xl border border-gray-200 bg-white px-3">
                    <select
                      value={sortOption}
                      onChange={(event) => setSortOption(event.target.value as (typeof SORT_OPTIONS)[number])}
                      className="w-full appearance-none bg-transparent py-2.5 pr-8 text-sm font-medium text-[#111827] outline-none"
                    >
                      {SORT_OPTIONS.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                    <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  </div>
                </div>

                {paginatedConsultants.length === 0 ? (
                  <div className="rounded-2xl border border-gray-200 bg-white py-16 text-center text-sm text-gray-500">
                    No consultants found matching your selected filters.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {paginatedConsultants.map((consultant) => (
                      <article
                        key={consultant.id}
                        className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start gap-3 mb-3">
                          <img
                            src={consultant.avatar}
                            alt={consultant.name}
                            className="w-11 h-11 rounded-lg object-cover border border-gray-100"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#111827] leading-tight">{consultant.name}</h3>
                            <p className="text-[11px] text-[#6B7280] truncate">{consultant.role}</p>
                            <div className="mt-1 flex items-center gap-1 text-[11px]">
                              <Star size={11} className="text-[#F59E0B] fill-[#F59E0B]" />
                              <span className="font-semibold text-[#111827]">{consultant.rating.toFixed(1)}</span>
                            </div>
                          </div>
                        </div>

                        <p className="text-[12px] text-[#667085] leading-relaxed line-clamp-2 mb-3">{consultant.about}</p>

                        <div className="mb-4 flex flex-wrap gap-1.5">
                          {consultant.tags.map((tag) => (
                            <span
                              key={`${consultant.id}-${tag}`}
                              className="rounded-full bg-[#F4F6F8] px-2 py-0.5 text-[10px] font-semibold text-[#00A859]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center justify-between border-t border-gray-100 pt-3">
                          <p className="text-[18px] font-bold text-[#111827]">
                            ${consultant.price.toFixed(0)}
                            <span className="text-xs font-medium text-gray-500"> / session</span>
                          </p>
                          <button
                            onClick={() => navigate(`/consultation/profile/${consultant.consultantId}`)}
                            className="rounded-lg bg-[#00A859] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#00904C]"
                          >
                            View More
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {totalPages > 1 && (
                  <div className="mt-6 flex items-center justify-center gap-1.5">
                    <button
                      onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                      className="w-8 h-8 rounded-lg border border-gray-200 text-gray-500 hover:bg-white disabled:opacity-40"
                    >
                      <ChevronLeft size={14} className="mx-auto" />
                    </button>

                    {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`w-8 h-8 rounded-lg text-sm font-semibold ${currentPage === page ? 'bg-[#00A859] text-white' : 'text-gray-600 hover:bg-white'}`}
                      >
                        {page}
                      </button>
                    ))}

                    <button
                      onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                      className="w-8 h-8 rounded-lg border border-gray-200 text-gray-500 hover:bg-white disabled:opacity-40"
                    >
                      <ChevronRight size={14} className="mx-auto" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </main>
      
      <Footer />
    </div>
  );
}
