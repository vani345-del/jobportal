import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import { API_BASE_URL, API_ENDPOINTS } from '../../config/api';
import { setProfile } from '../../store/slices/profile/userSlice';
import type { RootState } from '../../store';

const GEOAPIFY_KEY = import.meta.env.VITE_GEOAPIFY_API_KEY as string;

interface LocationParts {
    city: string;
    state: string;
    country: string;
    display: string;
}

interface GeoSuggestion {
    formatted: string;
    city?: string;
    state?: string;
    country?: string;
    lat?: number;
    lon?: number;
}

interface IndustryOption {
    id: number;
    name: string;
}

/** Minimal Geoapify autocomplete — no 3rd-party wrapper needed */
function LocationAutocomplete({
    value,
    onChange,
    onSelect,
}: {
    value: string;
    onChange: (v: string) => void;
    onSelect: (parts: LocationParts) => void;
}) {
    const [suggestions, setSuggestions] = useState<GeoSuggestion[]>([]);
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handle = (e: MouseEvent | TouchEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handle);
        document.addEventListener('touchstart', handle);
        return () => {
            document.removeEventListener('mousedown', handle);
            document.removeEventListener('touchstart', handle);
        };
    }, []);

    const fetch = async (q: string) => {
        if (q.length < 2) { setSuggestions([]); setOpen(false); return; }
        setLoading(true);
        try {
            const url = `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(q)}&type=city&format=json&apiKey=${GEOAPIFY_KEY}&limit=5`;
            const res = await axios.get(url);
            const results: GeoSuggestion[] = (res.data?.results || []).map((r: any) => ({
                formatted: r.formatted,
                city: r.city || r.town || r.village || r.county || '',
                state: r.state || r.state_code || '',
                country: r.country || '',
                lat: r.lat,
                lon: r.lon,
            }));
            setSuggestions(results);
            setOpen(results.length > 0);
        } catch { setSuggestions([]); }
        finally { setLoading(false); }
    };

    const handleInput = (v: string) => {
        onChange(v);
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => fetch(v), 300);
    };

    const handlePick = (s: GeoSuggestion) => {
        const display = [s.city, s.state, s.country].filter(Boolean).join(', ');
        onChange(display);
        onSelect({ city: s.city || '', state: s.state || '', country: s.country || '', display });
        setOpen(false);
        setSuggestions([]);
    };

    return (
        <div ref={containerRef} className="relative">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none z-10">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
            </div>
            <input
                type="text"
                value={value}
                onChange={e => handleInput(e.target.value)}
                onFocus={() => suggestions.length > 0 && setOpen(true)}
                onBlur={() => setTimeout(() => setOpen(false), 120)}
                placeholder="City, State, Country"
                className="w-full pl-11 pr-10 py-3 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-white"
            />
            {loading && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <div className="w-4 h-4 border-2 border-[#008459]/30 border-t-[#008459] rounded-full animate-spin" />
                </div>
            )}
            {open && suggestions.length > 0 && (
                <ul
                    className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden max-h-56 overflow-y-auto"
                    onMouseDown={(e) => e.preventDefault()}
                >
                    {suggestions.map((s, i) => (
                        <li
                            key={i}
                            onClick={() => handlePick(s)}
                            className="flex items-center gap-2 px-4 py-2.5 hover:bg-[#F0FBF6] cursor-pointer text-[13px] font-jakarta text-gray-700 border-b border-gray-100 last:border-0"
                        >
                            <svg className="w-3.5 h-3.5 text-[#008459] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            </svg>
                            <span className="truncate">{s.formatted}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export default function ConsultantInfo() {
    const { getToken } = useAuth();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const profileId = useSelector((state: RootState) => (state.user.profile as any)?.id as number | undefined);

    const [companyName, setCompanyName] = useState('');
    const [locationDisplay, setLocationDisplay] = useState('');
    const [locationParts, setLocationParts] = useState<LocationParts>({ city: '', state: '', country: '', display: '' });
    const [industryId, setIndustryId] = useState('');
    const [industries, setIndustries] = useState<IndustryOption[]>([]);
    const [industriesLoading, setIndustriesLoading] = useState(true);
    const [experience, setExperience] = useState('');
    const [credentials, setCredentials] = useState('');
    const [portfolioUrl, setPortfolioUrl] = useState('');
    const [linkedinUrl, setLinkedinUrl] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        let cancelled = false;

        const fetchIndustries = async () => {
            setIndustriesLoading(true);
            try {
                const res = await axios.get(`${API_BASE_URL}${API_ENDPOINTS.companies.industries}`);
                const raw = Array.isArray(res.data?.data) ? res.data.data : [];
                const normalized: IndustryOption[] = raw
                    .map((item: any) => ({
                        id: Number(item?.id),
                        name: String(item?.name ?? '').trim(),
                    }))
                    .filter((item: IndustryOption) => Number.isInteger(item.id) && item.id > 0 && item.name.length > 0);

                if (!cancelled) {
                    setIndustries(normalized);
                }
            } catch {
                if (!cancelled) {
                    setIndustries([]);
                }
            } finally {
                if (!cancelled) {
                    setIndustriesLoading(false);
                }
            }
        };

        fetchIndustries();
        return () => {
            cancelled = true;
        };
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!linkedinUrl) {
            setError('LinkedIn URL is required.');
            return;
        }
        setError('');
        setLoading(true);
        try {
            const token = await getToken();
            const browserTimeZone = (() => {
                try {
                    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
                } catch {
                    return '';
                }
            })();
            await axios.post(
                `${API_BASE_URL}/api/auth/consultant/apply`,
                {
                    companyName,
                    industryId: industryId ? Number(industryId) : null,
                    experience,
                    credentials,
                    portfolioUrl,
                    linkedinUrl,
                    location: locationDisplay,
                    city: locationParts.city,
                    state: locationParts.state,
                    country: locationParts.country,
                    timeZone: browserTimeZone,
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        ...(browserTimeZone ? { 'X-Timezone': browserTimeZone } : {}),
                    },
                },
            );
            dispatch(setProfile({
                id: profileId ?? 0,
                applicationStatus: 'PENDING',
                onboardingCompleted: true,
            }));
            localStorage.setItem('onboardingCompleted', 'true');
            navigate('/pending-verification');
        } catch (err: any) {
            setError(
                err.response?.data?.message ||
                err.message ||
                'Failed to submit application. Please try again.',
            );
        } finally {
            setLoading(false);
        }
    };

    const selectClass = 'w-full px-4 py-3 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-white appearance-none pr-9';
    const inputClass = 'w-full px-4 py-3 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-white';

    return (
        <div
            className="flex min-h-screen items-center justify-center p-4 md:p-8 font-sans relative"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            {/* Back link */}
            <div className="absolute top-6 left-6 md:top-10 md:left-12">
                <button
                    onClick={() => navigate('/signup/consultant')}
                    className="flex items-center gap-2 text-gray-700 hover:text-black font-medium text-[14px] transition-colors font-jakarta"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                        <path d="M15 19L8 12L15 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Back to Sign Up
                </button>
            </div>

            <div className="w-full max-w-135 mt-16 md:mt-0">
                {/* Card */}
                <div className="bg-white rounded-3xl shadow-[0_8px_40px_rgba(0,0,0,0.10)] overflow-hidden">
                    {/* Green header bar */}
                    <div className="bg-[#008459] px-8 py-6">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                </svg>
                            </div>
                            <div>
                                <h2 className="text-white font-bold text-[18px] font-jakarta">Consultant Information</h2>
                                <p className="text-white/70 text-[12px] font-jakarta">Tell us about yourself and your company</p>
                            </div>
                        </div>
                    </div>

                    {/* Form body */}
                    <div className="px-8 py-7">
                        {error && (
                            <div className="mb-5 rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-medium text-red-600 flex items-center gap-2 font-jakarta">
                                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {/* Company Name — full width */}
                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                                    Company Name
                                </label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={companyName}
                                        onChange={e => setCompanyName(e.target.value)}
                                        placeholder="E.g. Google, Microsoft"
                                        className={`${inputClass} pl-11`}
                                    />
                                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                        </svg>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                                    Credentials (Optional)
                                </label>
                                <input
                                    id="consultant-credentials"
                                    name="credentials"
                                    type="text"
                                    autoComplete="off"
                                    value={credentials}
                                    onChange={e => setCredentials(e.target.value)}
                                    placeholder="E.g. SHRM-CP Certified, Former Google Recruiter"
                                    className={inputClass}
                                />
                                <p className="mt-1 text-[11px] text-gray-500 font-jakarta">
                                    Add certifications or proof details for admin verification.
                                </p>
                            </div>

                            {/* Current Location — full width, Geoapify */}
                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                                    Current Location
                                </label>
                                <LocationAutocomplete
                                    value={locationDisplay}
                                    onChange={v => {
                                        setLocationDisplay(v);
                                        // If user manually edits, parse loosely
                                        const parts = v.split(',').map(s => s.trim());
                                        setLocationParts({
                                            city: parts[0] || '',
                                            state: parts[1] || '',
                                            country: parts[2] || '',
                                            display: v,
                                        });
                                    }}
                                    onSelect={parts => {
                                        setLocationDisplay(parts.display);
                                        setLocationParts(parts);
                                    }}
                                />
                                {locationParts.city && (
                                    <div className="mt-1.5 flex gap-2 flex-wrap">
                                        {locationParts.city && (
                                            <span className="text-[11px] bg-[#F0FBF6] text-[#008459] border border-[#008459]/20 rounded-full px-2.5 py-0.5 font-jakarta font-medium">
                                                {locationParts.city}
                                            </span>
                                        )}
                                        {locationParts.state && (
                                            <span className="text-[11px] bg-[#F0FBF6] text-[#008459] border border-[#008459]/20 rounded-full px-2.5 py-0.5 font-jakarta font-medium">
                                                {locationParts.state}
                                            </span>
                                        )}
                                        {locationParts.country && (
                                            <span className="text-[11px] bg-[#F0FBF6] text-[#008459] border border-[#008459]/20 rounded-full px-2.5 py-0.5 font-jakarta font-medium">
                                                {locationParts.country}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Industry — full width */}
                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">Industry</label>
                                <div className="relative">
                                    <select
                                        value={industryId}
                                        onChange={e => setIndustryId(e.target.value)}
                                        disabled={industriesLoading || industries.length === 0}
                                        className={selectClass}
                                    >
                                        <option value="" disabled>
                                            {industriesLoading ? 'Loading industries...' : 'Select industry'}
                                        </option>
                                        {industries.map(ind => (
                                            <option key={ind.id} value={ind.id}>{ind.name}</option>
                                        ))}
                                    </select>
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>
                                </div>
                                {!industriesLoading && industries.length === 0 && (
                                    <p className="mt-1 text-[11px] text-gray-500 font-jakarta">
                                        Industry list is unavailable right now.
                                    </p>
                                )}
                            </div>

                            {/* Experience — textarea */}
                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                                    Experience <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    required
                                    rows={3}
                                    value={experience}
                                    onChange={e => setExperience(e.target.value)}
                                    placeholder="E.g. 10+ years in tech recruiting, specialized in FAANG interviews..."
                                    className="w-full px-4 py-3 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-white resize-none"
                                />
                            </div>

                            {/* LinkedIn URL — full width, required */}
                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                                    LinkedIn URL <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <input
                                        type="url"
                                        required
                                        value={linkedinUrl}
                                        onChange={e => setLinkedinUrl(e.target.value)}
                                        placeholder="https://linkedin.com/in/your-profile"
                                        className={`${inputClass} pl-11`}
                                    />
                                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                                        </svg>
                                    </div>
                                </div>
                            </div>

                            {/* Portfolio URL */}
                            <div>
                                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                                    Portfolio / Website
                                </label>
                                <div className="relative">
                                    <input
                                        type="url"
                                        value={portfolioUrl}
                                        onChange={e => setPortfolioUrl(e.target.value)}
                                        placeholder="https://yourwebsite.com"
                                        className={`${inputClass} pl-11`}
                                    />
                                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                                        </svg>
                                    </div>
                                </div>
                            </div>

                            {/* Submit */}
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3.5 rounded-xl text-white font-bold text-[15px] transition-all hover:opacity-90 disabled:opacity-50 font-jakarta mt-2"
                                style={{ backgroundColor: '#1C1C1C' }}
                            >
                                {loading ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                        Submitting...
                                    </span>
                                ) : 'Sign Up Now!'}
                            </button>

                            <p className="text-center text-[13px] text-gray-400 font-jakarta pt-1">
                                Already Have Account?{' '}
                                <Link to="/login" className="text-[#008459] font-semibold hover:underline">Log In</Link>
                            </p>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
