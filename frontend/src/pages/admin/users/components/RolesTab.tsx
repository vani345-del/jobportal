import { useEffect, useState, useRef, useCallback } from 'react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { Search, ChevronDown, Loader2, ShieldCheck, UserCog } from 'lucide-react';
import { API_BASE_URL, API_ENDPOINTS } from '../../../../config/api';
import toast from 'react-hot-toast';

// Roles the admin can assign directly
const ASSIGNABLE_ROLES = ['job seeker', 'author', 'recruiter', 'consultant', 'agent'] as const;
type AssignableRole = typeof ASSIGNABLE_ROLES[number];

const ROLE_COLORS: Record<string, string> = {
    consultant: 'bg-[#E8F5FF] text-[#0072B5]',
    'job seeker': 'bg-[#F3F4F6] text-[#374151]',
    student:    'bg-[#FFF3E8] text-[#C05621]',
    recruiter:  'bg-[#EDE9FE] text-[#6D28D9]',
    author:     'bg-[#FFF9E8] text-[#B45309]',
    admin:      'bg-[#FEE2E2] text-[#DC2626]',
    'super admin': 'bg-[#FEE2E2] text-[#DC2626]',
    agent:      'bg-[#E8F5F0] text-[#0B7A56]',
    user:       'bg-[#F3F4F6] text-[#374151]',
};

const ROLE_DESCRIPTIONS: Record<AssignableRole, string> = {
    'job seeker': 'Default role — standard job seeker account',
    author:     'Can write and publish articles on the platform',
    recruiter:  'Can post jobs and manage applications',
    consultant: 'Can offer paid consultation sessions',
    agent:      'Assists job seekers with applications',
};

function getRoleBadge(role: string) {
    const key = role.toLowerCase();
    // Normalize user/student/job seeker to display as "Job Seeker"
    const isJobSeeker = key === 'user' || key === 'student' || key === 'job seeker' || key === 'job_seeker';
    const cls = ROLE_COLORS[isJobSeeker ? 'job seeker' : key] ?? 'bg-[#F3F4F6] text-[#374151]';
    const label = isJobSeeker ? 'Job Seeker' : role.charAt(0).toUpperCase() + role.slice(1);
    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${cls}`}>
            {label}
        </span>
    );
}

interface UserRow {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    avatar: string | null;
    role: string;
    location: string | null;
    created_at: string;
}

interface Meta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

// ── Role assignment dropdown per user ────────────────────────────
function RoleSelector({
    userId,
    currentRole,
    onRoleChanged,
}: {
    userId: number;
    currentRole: string;
    onRoleChanged: (id: number, newRole: string) => void;
}) {
    const { getToken } = useAuth();
    const [open, setOpen] = useState(false);
    const [assigning, setAssigning] = useState(false);
    const [dropUp, setDropUp] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const btnRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleToggle = () => {
        if (!open && btnRef.current) {
            // Measure space below the button — dropdown is ~220px tall (6 items × ~36px + header)
            const rect = btnRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            setDropUp(spaceBelow < 240);
        }
        setOpen((o) => !o);
    };

    const handleAssign = async (role: AssignableRole) => {
        // Normalize: "job seeker" in the dropdown maps to "job seeker" in the DB
        const normalizedCurrent = (['user', 'student', 'job_seeker'].includes(currentRole.toLowerCase()))
            ? 'job seeker'
            : currentRole.toLowerCase();
        if (role === normalizedCurrent) {
            setOpen(false);
            return;
        }
        setOpen(false);
        setAssigning(true);
        try {
            const token = await getToken();
            const url = (API_ENDPOINTS.admin as any).assignRole.replace(':id', String(userId));
            await axios.patch(
                `${API_BASE_URL}${url}`,
                { role },
                { headers: { Authorization: `Bearer ${token}` } },
            );
            onRoleChanged(userId, role);
            toast.success(`Role updated to ${role}`);
        } catch (err: any) {
            toast.error(err?.response?.data?.message || 'Failed to update role');
        } finally {
            setAssigning(false);
        }
    };

    return (
        <div className="relative" ref={ref}>
            <button
                ref={btnRef}
                onClick={handleToggle}
                disabled={assigning}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-40"
            >
                {assigning ? (
                    <Loader2 size={12} className="animate-spin" />
                ) : (
                    <UserCog size={12} />
                )}
                Change Role
                <ChevronDown size={11} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div
                    className="absolute right-0 w-52 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50"
                    style={dropUp ? { bottom: '100%', marginBottom: '4px' } : { top: '100%', marginTop: '4px' }}
                >
                    <p className="px-3 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                        Assign Role
                    </p>
                    {ASSIGNABLE_ROLES.map((role) => {
                        const normalizedCurrent = (['user', 'student', 'job_seeker'].includes(currentRole.toLowerCase()))
                            ? 'job seeker'
                            : currentRole.toLowerCase();
                        const isCurrent = role === normalizedCurrent;
                        return (
                            <button
                                key={role}
                                onClick={() => handleAssign(role)}
                                className={`w-full text-left px-3 py-2 text-[12px] transition-colors flex items-center justify-between gap-2 ${
                                    isCurrent
                                        ? 'bg-emerald-50 text-emerald-700 font-bold cursor-default'
                                        : 'text-gray-700 hover:bg-gray-50 font-medium'
                                }`}
                            >
                                <span className="capitalize">{role === 'job seeker' ? 'Job Seeker' : role}</span>
                                {isCurrent && (
                                    <ShieldCheck size={12} className="text-emerald-600 shrink-0" />
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// ── Main RolesTab ─────────────────────────────────────────────────
export default function RolesTab() {
    const { getToken } = useAuth();
    const [users, setUsers] = useState<UserRow[]>([]);
    const [meta, setMeta] = useState<Meta>({ total: 0, page: 1, limit: 15, totalPages: 1 });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('');

    // Debounce search
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search), 350);
        return () => clearTimeout(t);
    }, [search]);

    const fetchUsers = useCallback(
        async (page = 1) => {
            setLoading(true);
            setError(null);
            try {
                const token = await getToken();
                const params = new URLSearchParams({
                    page: String(page),
                    limit: '15',
                    search: debouncedSearch,
                    ...(roleFilter ? { role: roleFilter } : {}),
                });
                const res = await axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.admin.allUsers}?${params}`,
                    { headers: { Authorization: `Bearer ${token}` } },
                );
                const data = res.data?.data ?? res.data;
                setUsers(data?.users ?? data ?? []);
                if (data?.meta) setMeta(data.meta);
            } catch {
                setError('Failed to load users. Please try again.');
            } finally {
                setLoading(false);
            }
        },
        [getToken, debouncedSearch, roleFilter],
    );

    useEffect(() => {
        fetchUsers(1);
    }, [fetchUsers]);

    const handleRoleChanged = useCallback((id: number, newRole: string) => {
        setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role: newRole } : u)));
    }, []);

    return (
        <div className="space-y-4">
            {/* Info banner */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-start gap-3">
                <ShieldCheck size={16} className="text-emerald-600 mt-0.5 shrink-0" />
                <div>
                    <p className="text-sm font-semibold text-emerald-800">Admin Role Assignment</p>
                    <p className="text-xs text-emerald-700 mt-0.5">
                        Assign roles directly to any user. Once assigned, the user will see their new role dashboard on next login or page refresh.
                        Assignable roles: <strong>Author, Recruiter, Consultant, Agent, Student, User</strong>.
                    </p>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by name or email..."
                        className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    />
                </div>
                <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                >
                    <option value="">All Roles</option>
                    <option value="job seeker">Job Seeker</option>
                    <option value="author">Author</option>
                    <option value="recruiter">Recruiter</option>
                    <option value="consultant">Consultant</option>
                    <option value="agent">Agent</option>
                    <option value="admin">Admin</option>
                </select>
                <span className="text-xs text-gray-400 ml-auto">{meta.total} users</span>
            </div>

            {/* Role legend */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Role Descriptions</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                    {ASSIGNABLE_ROLES.map((role) => (
                        <div key={role} className="flex flex-col gap-1 p-2 rounded-lg bg-gray-50 border border-gray-100">
                            {getRoleBadge(role)}
                            <p className="text-[10px] text-gray-500 leading-tight mt-1">{ROLE_DESCRIPTIONS[role]}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-visible">
                {loading && (
                    <div className="flex items-center justify-center py-16 gap-2 text-gray-400">
                        <Loader2 size={18} className="animate-spin" />
                        <span className="text-sm">Loading users...</span>
                    </div>
                )}

                {error && !loading && (
                    <div className="text-center py-12 text-red-500 text-sm">{error}</div>
                )}

                {!loading && !error && users.length === 0 && (
                    <div className="text-center py-12 text-gray-400 text-sm">No users found.</div>
                )}

                {!loading && !error && users.length > 0 && (
                    <div className="w-full overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 border-b border-gray-100">
                            <tr>
                                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">User</th>
                                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Email</th>
                                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Current Role</th>
                                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Location</th>
                                <th className="text-right px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {users.map((user) => (
                                <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2.5">
                                            {user.avatar ? (
                                                <img src={user.avatar} alt="" className="w-8 h-8 rounded-full object-cover" />
                                            ) : (
                                                <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 text-xs font-bold">
                                                    {(user.first_name?.[0] || user.email[0]).toUpperCase()}
                                                </div>
                                            )}
                                            <span className="font-medium text-gray-900 text-[13px]">
                                                {[user.first_name, user.last_name].filter(Boolean).join(' ') || '—'}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-[12px] text-gray-500">{user.email}</td>
                                    <td className="px-4 py-3">{getRoleBadge(user.role)}</td>
                                    <td className="px-4 py-3 text-[12px] text-gray-400">{user.location || '—'}</td>
                                    <td className="px-4 py-3 text-right">
                                        {/* Don't allow changing admin/super admin roles */}
                                        {['admin', 'super admin'].includes(user.role.toLowerCase()) ? (
                                            <span className="text-[11px] text-gray-300 italic">Protected</span>
                                        ) : (
                                            <RoleSelector
                                                userId={user.id}
                                                currentRole={user.role}
                                                onRoleChanged={handleRoleChanged}
                                            />
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    </div>
                )}

                {/* Pagination */}
                {!loading && meta.totalPages > 1 && (
                    <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
                        <span className="text-xs text-gray-400">
                            Page {meta.page} of {meta.totalPages} · {meta.total} users
                        </span>
                        <div className="flex gap-2">
                            <button
                                onClick={() => fetchUsers(meta.page - 1)}
                                disabled={meta.page <= 1}
                                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                Previous
                            </button>
                            <button
                                onClick={() => fetchUsers(meta.page + 1)}
                                disabled={meta.page >= meta.totalPages}
                                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
