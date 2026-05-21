import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import {
    Search,
    Filter,
    Star,
    ChevronLeft,
    ChevronRight,
    User,
    Wallet,
    Clock,
    FileText,
    ArrowUpDown,
    Plus,
    Loader2,
    Tag,
    Crown,
} from 'lucide-react';
import AddCategoryModal from './AddCategoryModal';
import { useToast } from '../../../../context/ToastContext';
import type { AppDispatch, RootState } from '../../../../store';
import {
    fetchAdminCategories,
    fetchAdminConsultants,
    fetchAdminServices,
    type ConsultantDataRow,
} from '../../../../store/slices/admin';
import { getApiUrl } from '../../../../config/api';

interface ConsultationDataTabProps {
    onAddConsultant?: () => void;
}

function ServiceCardIcon({
    icon,
    serviceName,
}: {
    icon?: string | null;
    serviceName?: string;
}) {
    const [hasImageError, setHasImageError] = useState(false);
    const normalizedIcon = (icon || '').trim();
    const isUrlIcon = /^https?:\/\//i.test(normalizedIcon);

    return (
        <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-[#00A86B1A] text-emerald-600 overflow-hidden">
            {normalizedIcon && !hasImageError ? (
                isUrlIcon ? (
                    <img
                        src={normalizedIcon}
                        alt={`${serviceName || 'Service'} icon`}
                        className="w-5 h-5 object-contain"
                        onError={() => setHasImageError(true)}
                    />
                ) : (
                    <span className="text-sm font-semibold leading-none">{normalizedIcon}</span>
                )
            ) : (
                <FileText size={16} strokeWidth={2} />
            )}
        </div>
    );
}

export default function ConsultationDataTab({ onAddConsultant }: ConsultationDataTabProps) {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const dispatch = useDispatch<AppDispatch>();

    const {
        consultants,
        consultantsMeta,
        consultantsStatus,
        services,
        servicesStatus,
        categories,
        categoriesStatus,
    } = useSelector((state: RootState) => state.adminConsultation);

    const [searchQuery, setSearchQuery] = useState('');
    const [topConsultantSearch, setTopConsultantSearch] = useState('');
    const [topConsultantIds, setTopConsultantIds] = useState<Set<number>>(new Set());
    const [topConsultantProfiles, setTopConsultantProfiles] = useState<any[]>([]);
    const [togglingIds, setTogglingIds] = useState<Set<number>>(new Set());
    const [isTopConsultantModalOpen, setIsTopConsultantModalOpen] = useState(false);
    const [allConsultantsForModal, setAllConsultantsForModal] = useState<ConsultantDataRow[]>([]);
    const [loadingModalConsultants, setLoadingModalConsultants] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 6;
    const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);

    const totalPages = Math.max(1, consultantsMeta.totalPages || 1);
    const totalEntries = consultantsMeta.total || 0;
    const loadingConsultants = consultantsStatus === 'loading';
    const loadingServices = servicesStatus === 'loading';
    const loadingCategories = categoriesStatus === 'loading';

    const getRequiredToken = useCallback(async () => {
        const token = await getToken();
        if (!token) {
            throw new Error('Missing authentication token');
        }
        return token;
    }, [getToken]);

    const loadConsultants = useCallback(async (page: number, search: string) => {
        try {
            const token = await getRequiredToken();
            await dispatch(
                fetchAdminConsultants({
                    token,
                    page,
                    limit: pageSize,
                    search,
                }),
            ).unwrap();
        } catch (error) {
            console.error('Error fetching consultants:', error);
            showToast('Failed to load consultants.', 'error');
        }
    }, [dispatch, getRequiredToken, showToast]);

    const loadServices = useCallback(async () => {
        try {
            const token = await getRequiredToken();
            await dispatch(fetchAdminServices({ token })).unwrap();
        } catch (error) {
            console.error('Error fetching services:', error);
            showToast('Failed to load services.', 'error');
        }
    }, [dispatch, getRequiredToken, showToast]);

    const loadCategories = useCallback(async () => {
        try {
            const token = await getRequiredToken();
            await dispatch(
                fetchAdminCategories({
                    token,
                    categoryType: 'consultation',
                }),
            ).unwrap();
        } catch (error) {
            console.error('Error fetching categories:', error);
            showToast('Failed to load categories.', 'error');
        }
    }, [dispatch, getRequiredToken, showToast]);

    useEffect(() => {
        void loadConsultants(currentPage, searchQuery);
    }, [currentPage, loadConsultants, searchQuery]);

    useEffect(() => {
        void loadServices();
        void loadCategories();
        // Fetch top consultant IDs on mount
        void (async () => {
            try {
                const response = await axios.get(getApiUrl('/api/consultations/top-consultants'));
                const data = response.data || [];
                const ids = new Set<number>(
                    data.map((c: any) => Number(c.consultant_id))
                );
                setTopConsultantIds(ids);
                setTopConsultantProfiles(data);
            } catch (err) {
                console.error('Failed to fetch top consultants', err);
            }
        })();
    }, [loadCategories, loadServices]);

    const handleToggleTopConsultant = useCallback(async (consultantId: number, newValue: boolean) => {
        // Optimistic update
        setTopConsultantIds((prev) => {
            const next = new Set(prev);
            if (newValue) {
                next.add(consultantId);
            } else {
                next.delete(consultantId);
            }
            return next;
        });
        // Optimistic update for profiles
        if (newValue) {
            // Find consultant data from allConsultantsForModal or consultants list
            const consultantData = allConsultantsForModal.find((c) => c.id === consultantId) || consultants.find((c) => c.id === consultantId);
            if (consultantData) {
                setTopConsultantProfiles((prev) => [
                    ...prev,
                    {
                        consultant_id: consultantData.id,
                        first_name: consultantData.first_name,
                        last_name: consultantData.last_name,
                        avatar: consultantData.avatar,
                        current_position: consultantData.current_position,
                    },
                ]);
            }
        } else {
            setTopConsultantProfiles((prev) => prev.filter((p) => Number(p.consultant_id) !== consultantId));
        }
        setTogglingIds((prev) => new Set(prev).add(consultantId));

        try {
            const token = await getRequiredToken();
            await axios.patch(
                getApiUrl(`/api/admin/consultants/${consultantId}/top-consultant`),
                { is_top_consultant: newValue },
                { headers: { Authorization: `Bearer ${token}` } },
            );
        } catch (err) {
            // Revert on error
            setTopConsultantIds((prev) => {
                const next = new Set(prev);
                if (newValue) {
                    next.delete(consultantId);
                } else {
                    next.add(consultantId);
                }
                return next;
            });
            // Revert profiles
            if (newValue) {
                setTopConsultantProfiles((prev) => prev.filter((p) => Number(p.consultant_id) !== consultantId));
            }
            showToast('Failed to update top consultant status.', 'error');
        } finally {
            setTogglingIds((prev) => {
                const next = new Set(prev);
                next.delete(consultantId);
                return next;
            });
        }
    }, [getRequiredToken, showToast]);

    const pageNumbers = useMemo(
        () => Array.from({ length: Math.max(1, totalPages) }, (_, idx) => idx + 1),
        [totalPages],
    );

    const openTopConsultantModal = useCallback(async () => {
        setTopConsultantSearch('');
        setIsTopConsultantModalOpen(true);
        setLoadingModalConsultants(true);
        try {
            const token = await getRequiredToken();
            // Use the dedicated endpoint that reads directly from cp.consultant_profiles
            const response = await axios.get(
                getApiUrl('/api/admin/consultant-profiles-all'),
                { headers: { Authorization: `Bearer ${token}` } },
            );
            const data: ConsultantDataRow[] = (response.data || []);
            setAllConsultantsForModal(data);
        } catch (err) {
            console.error('Failed to load consultants for modal:', err);
            showToast('Failed to load consultants.', 'error');
        } finally {
            setLoadingModalConsultants(false);
        }
    }, [getRequiredToken, showToast]);

    const filteredTopConsultantList = useMemo(() => {
        if (!topConsultantSearch.trim()) return allConsultantsForModal;
        const q = topConsultantSearch.toLowerCase();
        return allConsultantsForModal.filter((c) => {
            const name = `${c.first_name || ''} ${c.last_name || ''}`.toLowerCase();
            return name.includes(q) || c.email.toLowerCase().includes(q);
        });
    }, [allConsultantsForModal, topConsultantSearch]);

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= totalPages) {
            setCurrentPage(newPage);
        }
    };

    const getInitials = (row: ConsultantDataRow) => {
        return `${row.first_name?.charAt(0) || ''}${row.last_name?.charAt(0) || ''}`.toUpperCase() || 'U';
    };

    const getName = (row: ConsultantDataRow) => {
        const full = `${row.first_name || ''} ${row.last_name || ''}`.trim();
        return full || row.email;
    };

    return (
        <>
            <div className="flex gap-4 mb-6">
                <div className="flex-1 relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search User"
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setCurrentPage(1);
                        }}
                        className="w-full pl-11 pr-4 py-3 rounded-lg border-none bg-white shadow-sm text-sm focus:ring-2 focus:ring-emerald-500 outline-none placeholder-gray-400"
                    />
                </div>
                <div className="flex gap-3">
                    <button className="bg-white border border-gray-100 text-gray-600 px-6 py-3 rounded-lg text-sm font-medium flex items-center gap-2 shadow-sm hover:bg-gray-50 transition-colors">
                        <Filter size={18} />
                        Filters
                    </button>
                    <button
                        onClick={() => onAddConsultant?.()}
                        className="bg-[#0B9D6E] hover:bg-emerald-700 text-white px-6 py-3 rounded-lg text-sm font-bold flex items-center gap-2 shadow-md transition-all active:scale-95"
                    >
                        <User size={18} strokeWidth={2.5} />
                        Add Consultant
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-12">
                <div className="overflow-x-auto min-h-[400px]">
                    {loadingConsultants ? (
                        <div className="flex flex-col items-center justify-center py-24">
                            <Loader2 className="w-8 h-8 text-[#0B9D6E] animate-spin mb-2" />
                            <p className="text-sm text-gray-500 font-medium">Loading consultants...</p>
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-100">
                                    <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider w-1/4">Consultant</th>
                                    <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider w-1/4">Services Enrolled</th>
                                    <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider w-1/6">Avg. Rating</th>
                                    <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider w-1/6">Revenue</th>
                                    <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider w-1/6">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {consultants.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-12 text-center text-gray-500 text-sm">
                                            No consultants found.
                                        </td>
                                    </tr>
                                ) : (
                                    consultants.map((consultant) => (
                                        <tr key={consultant.id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    {consultant.avatar ? (
                                                        <img
                                                            src={consultant.avatar}
                                                            alt={getName(consultant)}
                                                            className="w-10 h-10 rounded-full object-cover bg-gray-100"
                                                        />
                                                    ) : (
                                                        <div className="w-10 h-10 rounded-full bg-gray-200 text-gray-600 flex items-center justify-center font-medium text-sm">
                                                            {getInitials(consultant)}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="text-sm font-semibold text-gray-900">{getName(consultant)}</p>
                                                        {consultant.current_position ? (
                                                            <p className="text-xs text-gray-500">{consultant.current_position}</p>
                                                        ) : null}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-wrap gap-1.5 items-start max-w-[200px]">
                                                    {consultant.services && consultant.services.length > 0 ? (
                                                        Array.from(
                                                            new Set(consultant.services.map((s) => s.category || s.service || 'Service')),
                                                        )
                                                            .slice(0, 4)
                                                            .map((service, idx) => (
                                                                <span
                                                                    key={`${consultant.id}-${idx}`}
                                                                    className="bg-gray-100 text-gray-600 text-[10px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap"
                                                                >
                                                                    {service}
                                                                </span>
                                                            ))
                                                    ) : (
                                                        <span className="text-gray-400 text-[10px]">No services</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-1">
                                                    <Star
                                                        className={
                                                            Number(consultant.rating) > 0
                                                                ? 'text-yellow-400 fill-yellow-400'
                                                                : 'text-gray-300'
                                                        }
                                                        size={14}
                                                    />
                                                    <span className="text-sm font-semibold text-gray-900">
                                                        {Number(consultant.rating) > 0
                                                            ? Number(consultant.rating).toFixed(1)
                                                            : 'Not Rated'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-sm font-medium text-gray-900">$0.00</td>
                                            <td className="px-6 py-4">
                                                <button
                                                    onClick={() => navigate(`/admin/users/${consultant.id}`)}
                                                    className="border border-[#0B9D6E] text-[#0B9D6E] hover:bg-emerald-50 px-4 py-1.5 rounded-full text-xs font-medium transition-colors inline-block"
                                                >
                                                    View Details
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    )}
                </div>

                <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between bg-slate-50/30">
                    <span className="text-xs text-gray-500 font-medium">
                        Showing {consultants.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, totalEntries)} of {totalEntries} entries
                    </span>
                    <div className="flex items-center gap-1">
                        <button
                            disabled={currentPage === 1 || loadingConsultants}
                            onClick={() => handlePageChange(currentPage - 1)}
                            className="w-8 h-8 flex items-center justify-center rounded border border-gray-200 text-gray-500 hover:bg-white disabled:opacity-40 transition-all"
                        >
                            <ChevronLeft size={16} />
                        </button>

                        {pageNumbers.map((idx) => (
                            <button
                                key={idx}
                                onClick={() => handlePageChange(idx)}
                                disabled={loadingConsultants}
                                className={`w-8 h-8 flex items-center justify-center rounded text-sm font-bold transition-all ${
                                    currentPage === idx
                                        ? 'bg-[#0B9D6E] text-white shadow-md shadow-emerald-600/20'
                                        : 'border border-gray-200 text-gray-600 hover:bg-white hover:border-emerald-500 hover:text-emerald-600'
                                }`}
                            >
                                {idx}
                            </button>
                        ))}

                        <button
                            disabled={currentPage === totalPages || loadingConsultants}
                            onClick={() => handlePageChange(currentPage + 1)}
                            className="w-8 h-8 flex items-center justify-center rounded border border-gray-200 text-gray-500 hover:bg-white disabled:opacity-40 transition-all"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Top Consultants Section */}
            <div className="mb-8">
                <div className="mb-5 flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 mb-1 flex items-center gap-2">
                            <Crown size={20} className="text-amber-500" />
                            Top Consultants
                        </h2>
                        <p className="text-sm text-gray-500">Featured consultants shown on the public booking page.</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => void openTopConsultantModal()}
                        className="flex items-center gap-2 bg-[#0B9D6E] hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg text-sm font-bold shadow-sm transition-all active:scale-95"
                    >
                        <Plus size={16} strokeWidth={2.5} />
                        Add Consultant
                    </button>
                </div>

                {/* Featured consultant cards */}
                {topConsultantIds.size === 0 ? (
                    <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-10 text-center">
                        <Crown size={28} className="text-gray-300 mx-auto mb-2" />
                        <p className="text-sm text-gray-400 font-medium">No featured consultants yet</p>
                        <p className="text-xs text-gray-400 mt-1">Click "Add Consultant" to feature someone</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {topConsultantProfiles.map((profile) => {
                                const consultantId = Number(profile.consultant_id);
                                const initials = `${profile.first_name?.charAt(0) || ''}${profile.last_name?.charAt(0) || ''}`.toUpperCase() || 'U';
                                const name = `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || 'Unknown';
                                const isToggling = togglingIds.has(consultantId);
                                const rating = Number(profile.rating) || 0;
                                const totalSessions = profile.total_sessions || profile.feedback?.length || 0;
                                const services = profile.services || [];
                                return (
                                    <div
                                        key={consultantId}
                                        className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all p-5 flex flex-col cursor-pointer relative"
                                        onClick={() => navigate(`/admin/users/${consultantId}`)}
                                    >
                                        {/* Toggle switch top-right */}
                                        <div className="absolute top-3 right-3" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                type="button"
                                                disabled={isToggling}
                                                onClick={() => void handleToggleTopConsultant(consultantId, false)}
                                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed bg-[#0B9D6E]`}
                                                title="Toggle off to remove from featured"
                                            >
                                                <span className="pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 translate-x-4" />
                                            </button>
                                        </div>

                                        {/* Avatar + Name */}
                                        <div className="flex items-center gap-3 mb-3">
                                            {profile.avatar ? (
                                                <img
                                                    src={profile.avatar}
                                                    alt={name}
                                                    className="w-12 h-12 rounded-full object-cover border-2 border-emerald-200 shrink-0"
                                                />
                                            ) : (
                                                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#0B9D6E] to-[#008459] text-white flex items-center justify-center font-bold text-base border-2 border-emerald-200 shrink-0">
                                                    {initials}
                                                </div>
                                            )}
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-bold text-gray-900 truncate">{name}</p>
                                                {profile.current_position && (
                                                    <p className="text-xs text-gray-500 truncate">{profile.current_position}</p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Email */}
                                        {profile.email && (
                                            <p className="text-xs text-gray-400 truncate mb-2">📧 {profile.email}</p>
                                        )}

                                        {/* Stats row */}
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="flex items-center gap-1">
                                                <Star size={12} className={rating > 0 ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'} />
                                                <span className="text-xs font-semibold text-gray-700">
                                                    {rating > 0 ? rating.toFixed(1) : 'New'}
                                                </span>
                                            </div>
                                            <span className="text-gray-200">|</span>
                                            <div className="flex items-center gap-1">
                                                <Clock size={12} className="text-gray-400" />
                                                <span className="text-xs text-gray-600">{totalSessions} sessions</span>
                                            </div>
                                        </div>

                                        {/* Services */}
                                        {services.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 mb-3">
                                                {services.slice(0, 3).map((s: any) => (
                                                    <span
                                                        key={s.id}
                                                        className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100"
                                                    >
                                                        {s.title || s.service || 'Service'}
                                                    </span>
                                                ))}
                                                {services.length > 3 && (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-50 text-gray-500 border border-gray-100">
                                                        +{services.length - 3} more
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        {/* View Profile button */}
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                navigate(`/admin/users/${consultantId}`);
                                            }}
                                            className="mt-auto w-full py-2 rounded-xl bg-[#0B9D6E] hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                                        >
                                            View Profile
                                        </button>
                                    </div>
                                );
                            })}
                    </div>
                )}
            </div>

            {/* Top Consultant Picker Modal */}
            {isTopConsultantModalOpen && (
                <div
                    className="fixed inset-0 z-[99999] flex items-center justify-center p-4"
                    style={{ background: 'rgba(15,23,42,0.5)', backdropFilter: 'blur(2px)' }}
                    onClick={() => setIsTopConsultantModalOpen(false)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col overflow-hidden"
                        style={{ maxHeight: '80vh' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                            <div>
                                <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                                    <Crown size={16} className="text-amber-500" />
                                    Select Top Consultants
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">Toggle to feature on the public booking page</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsTopConsultantModalOpen(false)}
                                className="w-8 h-8 flex items-center justify-center rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors"
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {/* Search */}
                        <div className="px-4 py-3 border-b border-gray-50">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
                                <input
                                    type="text"
                                    placeholder="Search by name or email..."
                                    value={topConsultantSearch}
                                    onChange={(e) => setTopConsultantSearch(e.target.value)}
                                    autoFocus
                                    className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none placeholder-gray-400 transition-all"
                                />
                            </div>
                        </div>

                        {/* Consultant List */}
                        <div className="overflow-y-auto flex-1">
                            {loadingModalConsultants ? (
                                <div className="flex items-center justify-center py-10">
                                    <Loader2 className="w-6 h-6 text-[#0B9D6E] animate-spin mr-2" />
                                    <span className="text-sm text-gray-500">Loading...</span>
                                </div>
                            ) : filteredTopConsultantList.length === 0 ? (
                                <div className="py-10 text-center text-gray-400 text-sm">No consultants found.</div>
                            ) : (
                                <ul className="divide-y divide-gray-50">
                                    {filteredTopConsultantList.map((consultant) => {
                                        const isTop = topConsultantIds.has(consultant.id);
                                        const isToggling = togglingIds.has(consultant.id);
                                        const initials = `${consultant.first_name?.charAt(0) || ''}${consultant.last_name?.charAt(0) || ''}`.toUpperCase() || 'U';
                                        const name = `${consultant.first_name || ''} ${consultant.last_name || ''}`.trim() || consultant.email;
                                        return (
                                            <li key={consultant.id} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50/60 transition-colors">
                                                {consultant.avatar ? (
                                                    <img src={consultant.avatar} alt={name} className="w-9 h-9 rounded-full object-cover bg-gray-100 shrink-0" />
                                                ) : (
                                                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex items-center justify-center font-bold text-xs shrink-0">
                                                        {initials}
                                                    </div>
                                                )}
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <p className="text-sm font-semibold text-gray-900 truncate">{name}</p>
                                                        {isTop && (
                                                            <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                                                                Featured
                                                            </span>
                                                        )}
                                                    </div>
                                                    {consultant.current_position && (
                                                        <p className="text-xs text-gray-500 truncate">{consultant.current_position}</p>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={isToggling}
                                                    onClick={() => void handleToggleTopConsultant(consultant.id, !isTop)}
                                                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
                                                        isTop ? 'bg-[#0B9D6E]' : 'bg-gray-200'
                                                    }`}
                                                >
                                                    <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${isTop ? 'translate-x-4' : 'translate-x-0'}`} />
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="px-5 py-3 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
                            <span className="text-xs text-gray-500">{topConsultantIds.size} consultant{topConsultantIds.size !== 1 ? 's' : ''} featured</span>
                            <button
                                type="button"
                                onClick={() => setIsTopConsultantModalOpen(false)}
                                className="px-4 py-2 bg-[#0B9D6E] hover:bg-emerald-700 text-white text-sm font-bold rounded-lg transition-colors"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Service Management ─────────────────────────────────────────── */}
            <div className="mb-6 flex items-end justify-between">
                <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-1">Service Management</h2>
                    <p className="text-sm text-gray-500">Manage, monitor and update your consulting service portfolio.</p>
                </div>
                <div className="flex gap-3">
                    <button className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-gray-50 transition-colors shadow-sm">
                        <Filter size={16} className="text-gray-400" />
                        Filter
                    </button>
                    <button className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-gray-50 transition-colors shadow-sm">
                        <ArrowUpDown size={16} className="text-gray-400" />
                        Sort
                    </button>
                    <button
                        onClick={() => navigate('/admin/services/add')}
                        className="bg-[#0B9D6E] hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 shadow-sm transition-all active:scale-95"
                    >
                        <Plus size={16} strokeWidth={2.5} />
                        Add Service
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                {loadingServices ? (
                    <div className="col-span-full py-20 flex flex-col items-center justify-center bg-white rounded-2xl border border-gray-100 shadow-sm">
                        <Loader2 className="w-10 h-10 text-[#0B9D6E] animate-spin mb-4" />
                        <p className="text-gray-500 font-medium">Loading service portfolio...</p>
                    </div>
                ) : services.length === 0 ? (
                    <div className="col-span-full py-20 text-center bg-white rounded-2xl border border-gray-100 shadow-sm">
                        <p className="text-gray-500">No services defined yet.</p>
                    </div>
                ) : (
                    services.map((service) => (
                        <div
                            key={service.id}
                            className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col h-full hover:shadow-md transition-shadow"
                        >
                            <div className="flex gap-4 mb-4">
                                <ServiceCardIcon icon={service.icon} serviceName={service.service} />
                                <div className="flex-1">
                                    <div className="flex justify-between items-start gap-2">
                                        <h3 className="text-base font-bold text-gray-900 mb-1">{service.service}</h3>
                                        <span className="bg-gray-100 text-gray-500 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider whitespace-nowrap">
                                            {service.category?.category || 'General'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">
                                        {service.description || 'No description provided.'}
                                    </p>
                                </div>
                            </div>

                            <div className="mt-auto">
                                <div className="flex items-center gap-4 mb-2">
                                    <div className="flex items-center gap-1.5 text-xs text-gray-500">
                                        <User size={14} className="text-emerald-600" />
                                        <span>{service.status ? 'Active Item' : 'Inactive'}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-gray-500">
                                        <Wallet size={14} className="text-emerald-600" />
                                        <span>${Number(service.default_price || 0)} / hr</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-5">
                                    <Clock size={14} className="text-emerald-600" />
                                    <span>{service.default_duration_minutes} Mins</span>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => navigate(`/admin/services/details/${service.id}`)}
                                    className="w-full bg-[#EAF7F2] text-[#0B9D6E] hover:bg-[#d6f0e6] py-2.5 rounded-lg text-sm font-semibold transition-colors text-center block"
                                >
                                    Manage Service
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            <div className="mb-6 flex items-end justify-between">
                <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-1">Category Management</h2>
                    <p className="text-sm text-gray-500">Organize and manage service categories for better navigation.</p>
                </div>
                <button
                    onClick={() => setIsAddCategoryModalOpen(true)}
                    className="bg-white border border-emerald-500 text-emerald-600 hover:bg-emerald-50 px-6 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all active:scale-95 shadow-sm"
                >
                    <Tag size={16} strokeWidth={2.5} />
                    Add Category
                </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
                {loadingCategories ? (
                    <div className="col-span-full py-16 flex flex-col items-center justify-center bg-white rounded-2xl border border-gray-100 shadow-sm">
                        <Loader2 className="w-8 h-8 text-[#0B9D6E] animate-spin mb-2" />
                        <p className="text-gray-500 font-medium">Loading categories...</p>
                    </div>
                ) : categories.length === 0 ? (
                    <div className="col-span-full py-16 text-center bg-white rounded-2xl border border-gray-100 shadow-sm">
                        <p className="text-gray-500">No categories found.</p>
                    </div>
                ) : (
                    categories.map((cat) => (
                        <div
                            key={cat.id}
                            className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 hover:border-emerald-500/50 hover:shadow-md transition-all group"
                        >
                            <div className="flex items-start justify-between mb-3">
                                <div className="p-2 bg-emerald-50 rounded-lg group-hover:bg-emerald-100 transition-colors">
                                    <Tag className="w-5 h-5 text-emerald-600" />
                                </div>
                                <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-bold uppercase">
                                    {cat.category_type || 'consultation'}
                                </span>
                            </div>
                            <h3 className="font-bold text-gray-900 mb-1 group-hover:text-emerald-700 transition-colors">{cat.category}</h3>
                            <p className="text-xs text-gray-500 line-clamp-2">
                                {cat.description || 'Consultation services and mentorship programs.'}
                            </p>
                        </div>
                    ))
                )}
            </div>

            <AddCategoryModal
                isOpen={isAddCategoryModalOpen}
                onClose={() => setIsAddCategoryModalOpen(false)}
                onSuccess={loadCategories}
            />
        </>
    );
}
