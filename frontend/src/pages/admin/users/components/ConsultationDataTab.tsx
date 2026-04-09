import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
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
    }, [loadCategories, loadServices]);

    const pageNumbers = useMemo(
        () => Array.from({ length: Math.max(1, totalPages) }, (_, idx) => idx + 1),
        [totalPages],
    );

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
