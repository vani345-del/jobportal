import { useEffect, useState, useRef, useCallback } from 'react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { Search, SlidersHorizontal, ChevronDown, MoreVertical, Loader2 } from 'lucide-react';
import { API_BASE_URL, API_ENDPOINTS } from '../../../../config/api';

interface UserRow {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    avatar: string | null;
    role: string;
    location: string | null;
    visa_status: string | null;
    referral_count: number;
    experience_years: number | null;
    status: 'Active' | 'Pending' | 'Inactive';
    is_active: boolean;
    created_at: string;
}

interface Meta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

const ROLE_COLORS: Record<string, string> = {
    consultant: 'bg-[#E8F5FF] text-[#0072B5]',
    student: 'bg-[#FFF3E8] text-[#C05621]',
    recruiter: 'bg-[#EDE9FE] text-[#6D28D9]',
    author: 'bg-[#FFF9E8] text-[#B45309]',
    admin: 'bg-[#FEE2E2] text-[#DC2626]',
    'super admin': 'bg-[#FEE2E2] text-[#DC2626]',
    agent: 'bg-[#E8F5F0] text-[#0B7A56]',
    user: 'bg-[#F3F4F6] text-[#374151]',
};

function getRoleBadge(role: string) {
    const key = role.toLowerCase();
    const cls = ROLE_COLORS[key] ?? 'bg-[#F3F4F6] text-[#374151]';
    const label = role.charAt(0).toUpperCase() + role.slice(1);
    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${cls}`}>
            {label}
        </span>
    );
}

function ActionMenu({ userId, userRole, userStatus, isActive, onStatusChanged }: { userId: number; userRole: string; userStatus: string; isActive: boolean; onStatusChanged: (id: number, isActive: boolean) => void }) {
    const { getToken } = useAuth();
    const [open, setOpen] = useState(false);
    const [toggling, setToggling] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    // Don't show action menu for admin/super admin
    const isAdmin = ['admin', 'super admin'].includes(userRole.toLowerCase());

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleToggleStatus = async () => {
        setOpen(false);
        setToggling(true);
        try {
            const token = await getToken();
            const url = (API_ENDPOINTS.admin as any).toggleUserStatus.replace(':id', String(userId));
            await axios.patch(`${API_BASE_URL}${url}`, { is_active: !isActive }, {
                headers: { Authorization: `Bearer ${token}` },
            });
            onStatusChanged(userId, !isActive);
        } catch {
            // silent — user can retry
        } finally {
            setToggling(false);
        }
    };

    if (isAdmin) return null;

    return (
        <div className="relative" ref={ref}>
            <button
                onClick={() => setOpen((o) => !o)}
                disabled={toggling}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-40"
            >
                {toggling ? <Loader2 size={16} className="animate-spin" /> : <MoreVertical size={16} />}
            </button>
            {open && (
                <div className="absolute right-0 mt-1 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-10 text-[13px]">
                    <button
                        onClick={handleToggleStatus}
                        className={`w-full text-left px-4 py-2 font-medium ${
                            isActive
                                ? 'hover:bg-red-50 text-red-600'
                                : 'hover:bg-emerald-50 text-emerald-600'
                        }`}
                    >
                        {isActive ? 'Deactivate User' : 'Activate User'}
                    </button>
                </div>
            )}
        </div>
    );
}

const ROLE_OPTIONS = ['', 'user', 'student', 'consultant', 'recruiter', 'author', 'admin'];

export default function AllUsersTab() {
    const { getToken } = useAuth();
    const [users, setUsers] = useState<UserRow[]>([]);
    const [meta, setMeta] = useState<Meta>({ total: 0, page: 1, limit: 10, totalPages: 1 });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleStatusChanged = useCallback((id: number, newIsActive: boolean) => {
        setUsers((prev) => prev.map((u) => u.id === id ? {
            ...u,
            is_active: newIsActive,
            status: newIsActive ? (u.status === 'Inactive' ? 'Active' : u.status) : 'Inactive',
        } : u));
    }, []);

    // Filters
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [roleFilter, setRoleFilter] = useState('');
    const [locationFilter, setLocationFilter] = useState('');
    const [page, setPage] = useState(1);

    // Debounce search
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search), 350);
        return () => clearTimeout(t);
    }, [search]);

    // Reset to page 1 when filters change
    useEffect(() => {
        setPage(1);
    }, [debouncedSearch, roleFilter, locationFilter]);

    useEffect(() => {
        let cancelled = false;
        const fetch = async () => {
            setLoading(true);
            setError(null);
            try {
                const token = await getToken();
                const params = new URLSearchParams({
                    page: String(page),
                    limit: '10',
                    ...(debouncedSearch ? { search: debouncedSearch } : {}),
                    ...(roleFilter ? { role: roleFilter } : {}),
                    ...(locationFilter ? { location: locationFilter } : {}),
                });
                const res = await axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.admin.allUsers}?${params}`,
                    { headers: { Authorization: `Bearer ${token}` } },
                );
                if (cancelled) return;
                const d = (res.data as any)?.data ?? res.data?.data ?? [];
                const m = (res.data as any)?.meta ?? res.data?.meta ?? {};
                setUsers(Array.isArray(d) ? d : []);
                setMeta(m);
            } catch (e: any) {
                if (!cancelled) setError(e?.response?.data?.message || 'Failed to load users.');
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        fetch();
        return () => { cancelled = true; };
    }, [page, debouncedSearch, roleFilter, locationFilter]);

    const totalPages = meta.totalPages || 1;
    const showing = users.length;
    const from = showing ? (page - 1) * 10 + 1 : 0;
    const to = from + showing - 1;

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            {/* Toolbar */}
            <div className="px-5 pt-5 pb-3 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                    <div className="relative flex-1 max-w-sm">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search User"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 text-gray-700 placeholder-gray-400"
                        />
                    </div>
                    <button
                        onClick={() => setShowFilters((v) => !v)}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-[13px] font-medium transition-colors ${showFilters ? 'bg-[#0B9D6E] text-white border-[#0B9D6E]' : 'border-gray-200 text-gray-600 hover:border-[#0B9D6E] hover:text-[#0B9D6E]'}`}
                    >
                        <SlidersHorizontal size={14} />
                        Filters
                    </button>
                </div>

                {showFilters && (
                    <div className="rounded-xl border border-gray-100 bg-[#F9FAFB] p-4">
                        <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-3">Advance Filters</p>
                        <div className="flex flex-wrap gap-3">
                            {/* Location */}
                            <div className="relative">
                                <select
                                    value={locationFilter}
                                    onChange={(e) => setLocationFilter(e.target.value)}
                                    className="appearance-none pl-3 pr-7 py-2 rounded-lg border border-gray-200 bg-white text-[12px] text-gray-700 focus:outline-none focus:ring-1 focus:ring-emerald-400 cursor-pointer"
                                >
                                    <option value="">Locations</option>
                                    <option value="new york">New York</option>
                                    <option value="austin">Austin</option>
                                    <option value="naperville">Naperville</option>
                                    <option value="chicago">Chicago</option>
                                    <option value="toledo">Toledo</option>
                                    <option value="fairfield">Fairfield</option>
                                </select>
                                <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            </div>
                            {/* Role */}
                            <div className="relative">
                                <select
                                    value={roleFilter}
                                    onChange={(e) => setRoleFilter(e.target.value)}
                                    className="appearance-none pl-3 pr-7 py-2 rounded-lg border border-gray-200 bg-white text-[12px] text-gray-700 focus:outline-none focus:ring-1 focus:ring-emerald-400 cursor-pointer"
                                >
                                    {ROLE_OPTIONS.map((r) => (
                                        <option key={r} value={r}>{r ? r.charAt(0).toUpperCase() + r.slice(1) : 'Role'}</option>
                                    ))}
                                </select>
                                <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            </div>
                            {/* Reset */}
                            {(roleFilter || locationFilter) && (
                                <button
                                    onClick={() => { setRoleFilter(''); setLocationFilter(''); }}
                                    className="px-3 py-2 rounded-lg border border-red-200 text-red-500 text-[12px] hover:bg-red-50 transition-colors"
                                >
                                    Reset
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead>
                        <tr className="border-t border-gray-100 bg-[#F9FAFB]">
                            <th className="px-5 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap">Job Details</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap">Roles</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap">Location</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap">Visa</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap">Experience</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap">Referrals</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap">Status</th>
                            <th className="px-4 py-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap"></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {loading && (
                            <tr>
                                <td colSpan={8} className="py-16 text-center">
                                    <Loader2 size={28} className="animate-spin text-[#0B9D6E] mx-auto" />
                                </td>
                            </tr>
                        )}
                        {!loading && error && (
                            <tr>
                                <td colSpan={8} className="py-12 text-center text-[13px] text-red-500">{error}</td>
                            </tr>
                        )}
                        {!loading && !error && users.length === 0 && (
                            <tr>
                                <td colSpan={8} className="py-16 text-center text-[13px] text-gray-400">No users found.</td>
                            </tr>
                        )}
                        {!loading && users.map((u) => (
                            <tr key={u.id} className="hover:bg-gray-50/60 transition-colors">
                                {/* Job Details */}
                                <td className="px-5 py-3.5">
                                    <div className="flex items-center gap-3">
                                        {u.avatar ? (
                                            <img src={u.avatar} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                                        ) : (
                                            <div className="w-9 h-9 rounded-full bg-[#E8F5F0] flex items-center justify-center flex-shrink-0 text-[#0B9D6E] font-bold text-[13px]">
                                                {(u.first_name?.[0] || u.email?.[0] || '?').toUpperCase()}
                                            </div>
                                        )}
                                        <div className="min-w-0">
                                            <p className="text-[13px] font-semibold text-gray-800 truncate max-w-[150px]">
                                                {[u.first_name, u.last_name].filter(Boolean).join(' ') || '—'}
                                            </p>
                                            <p className="text-[11px] text-gray-400 truncate max-w-[150px]">{u.email}</p>
                                        </div>
                                    </div>
                                </td>
                                {/* Role */}
                                <td className="px-4 py-3.5">{getRoleBadge(u.role)}</td>
                                {/* Location */}
                                <td className="px-4 py-3.5 text-[13px] text-gray-600 whitespace-nowrap">
                                    {u.location || <span className="text-gray-300">—</span>}
                                </td>
                                {/* Visa */}
                                <td className="px-4 py-3.5 text-[13px] text-gray-600 whitespace-nowrap">
                                    {u.visa_status || <span className="text-gray-300">—</span>}
                                </td>
                                {/* Experience */}
                                <td className="px-4 py-3.5 text-[13px] text-gray-600 whitespace-nowrap">
                                    {u.experience_years !== null ? `${u.experience_years} year${u.experience_years !== 1 ? 's' : ''}` : <span className="text-gray-300">—</span>}
                                </td>
                                {/* Referrals */}
                                <td className="px-4 py-3.5 text-[13px] text-gray-800 font-medium whitespace-nowrap">
                                    {u.referral_count}
                                </td>
                                {/* Status */}
                                <td className="px-4 py-3.5">
                                    <span
                                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                            u.status === 'Active'
                                                ? 'bg-[#E8F5F0] text-[#0B7A56]'
                                                : u.status === 'Inactive'
                                                    ? 'bg-red-50 text-red-600'
                                                    : 'bg-[#FFF9E8] text-[#B45309]'
                                        }`}
                                    >
                                        {u.status}
                                    </span>
                                </td>
                                {/* Action */}
                                <td className="px-4 py-3.5">
                                    <ActionMenu userId={u.id} userRole={u.role} userStatus={u.status} isActive={u.is_active} onStatusChanged={handleStatusChanged} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between">
                <p className="text-[12px] text-gray-500">
                    {meta.total > 0
                        ? `Showing ${from} to ${to} of ${meta.total} results`
                        : 'No results'}
                </p>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={page <= 1 || loading}
                        className="px-3.5 py-1.5 rounded-lg border border-gray-200 text-[12px] font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                        Previous
                    </button>
                    <button
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        disabled={page >= totalPages || loading}
                        className="px-3.5 py-1.5 rounded-lg border border-gray-200 text-[12px] font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                        Next
                    </button>
                </div>
            </div>
        </div>
    );
}
