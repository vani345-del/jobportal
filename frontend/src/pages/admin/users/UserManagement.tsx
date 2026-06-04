import { useEffect, useState } from 'react';
import {
    Users,
    X,
    Copy,
    Check,
    Loader2,
    AlertCircle,
    Wallet,
    Clock,
    Briefcase,
    CheckCircle2,
    BarChart2,
} from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { API_BASE_URL, API_ENDPOINTS } from '../../../config/api';
import ConsultationDataTab from './components/ConsultationDataTab';
import EventManagementTab from '../events/EventManagementTab';
import AllUsersTab from './components/AllUsersTab';
import RolesTab from './components/RolesTab';

const PAYMENT_FREQUENCY_OPTIONS = ['Monthly', 'Weekly', 'Per Session'];
const CURRENCY_OPTIONS = ['USD - US Dollar', 'EUR - Euro', 'GBP - British Pound', 'CAD - Canadian Dollar'];

interface InvitePayload {
    fullName: string;
    email: string;
    commissionPct: number;
    paymentFrequency: string;
    currency: string;
}

interface InviteResult {
    inviteLink: string;
}

type StatCard = {
    title: string;
    value: string;
    trend: string | null;
    isNegative?: boolean;
    icon: React.ElementType;
    iconBg: string;
};

const CONSULTATION_STATS_DEFAULT: StatCard[] = [
    { title: 'Total Revenue', value: '$42,500.00', trend: '+ 22%', icon: Wallet, iconBg: 'bg-emerald-500' },
    { title: 'Avg Session Time', value: '45.2 min', trend: '+ 22%', icon: Clock, iconBg: 'bg-emerald-500' },
    { title: 'Active Consultants', value: '128', trend: '+ 18.2%', icon: Briefcase, iconBg: 'bg-emerald-500' },
    { title: 'Client Satisfaction', value: '94.8%', trend: null, icon: CheckCircle2, iconBg: 'bg-emerald-500' },
];

const STAT_ICONS: Record<string, { icon: React.ElementType; bg: string }> = {
    'Job Applied': { icon: BarChart2, bg: 'bg-blue-500' },
    'Interviewed': { icon: Users, bg: 'bg-purple-500' },
    'Offer Made': { icon: CheckCircle2, bg: 'bg-emerald-500' },
    'Rejected People': { icon: AlertCircle, bg: 'bg-red-500' },
    'Total Revenue': { icon: Wallet, bg: 'bg-emerald-500' },
    'Completed Sessions': { icon: Clock, bg: 'bg-emerald-500' },
    'Active Consultants': { icon: Briefcase, bg: 'bg-emerald-500' },
    'Client Satisfaction': { icon: CheckCircle2, bg: 'bg-emerald-500' },
};

function AddConsultantModal({ onClose }: { onClose: () => void }) {
    const { getToken } = useAuth();
    const [form, setForm] = useState<InvitePayload>({
        fullName: '',
        email: '',
        commissionPct: 12,
        paymentFrequency: 'Monthly',
        currency: 'USD - US Dollar',
    });
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<InviteResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const handleChange = (field: keyof InvitePayload, value: string | number) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.fullName.trim() || !form.email.trim()) return;
        setError(null);
        setSubmitting(true);
        try {
            const token = await getToken();
            const res = await axios.post(
                `${API_BASE_URL}/api/admin/invite-consultant`,
                form,
                { headers: { Authorization: `Bearer ${token}` } },
            );
            const data = res.data?.data ?? res.data;
            setResult({ inviteLink: data.inviteLink });
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Failed to send invitation. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleCopy = () => {
        if (result?.inviteLink) {
            navigator.clipboard.writeText(result.inviteLink);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    return (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40 p-4 overflow-y-auto" style={{ zIndex: 10000 }}>
            <div
                className="bg-white rounded-2xl w-full max-w-[440px] shadow-2xl border border-gray-100 overflow-hidden"
                style={{ maxHeight: '90vh', overflowY: 'auto' }}
            >
                {/* Header */}
                <div className="flex items-start justify-between p-6 pb-2">
                    <div>
                        <h2 className="text-[18px] font-bold text-gray-900 font-jakarta">Add Consultant</h2>
                        <p className="text-[12px] text-gray-500 mt-1 font-jakarta">
                            Define the financial structure and legal agreement<br />for the new consultant.
                        </p>
                    </div>
                    <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-all">
                        <X size={18} />
                    </button>
                </div>

                {result ? (
                    /* Success state — show invite link */
                    <div className="p-6 pt-4">
                        <div className="bg-green-50 border border-green-100 rounded-xl p-5 mb-4 text-center">
                            <Check className="w-8 h-8 text-green-600 mx-auto mb-2" />
                            <p className="text-[14px] font-bold text-green-800 font-jakarta">Invitation Sent!</p>
                            <p className="text-[12px] text-green-600 font-jakarta mt-1">
                                An email has been sent to <strong>{form.email}</strong>
                            </p>
                        </div>

                        <div>
                            <label className="block text-[12px] font-semibold text-gray-700 font-jakarta mb-1">Consultant Invite Link</label>
                            <div className="flex items-center gap-2 p-3 bg-gray-50 border border-gray-200 rounded-xl">
                                <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 015.656 0l4 4a4 4 0 01-5.656 5.656l-1.102-1.101" />
                                </svg>
                                <span className="text-[12px] text-gray-600 font-jakarta flex-1 truncate">{result.inviteLink}</span>
                                <button
                                    onClick={handleCopy}
                                    className="flex items-center gap-1.5 text-[12px] font-semibold text-[#008459] border border-[#008459] px-3 py-1.5 rounded-lg hover:bg-[#008459] hover:text-white transition-all font-jakarta flex-shrink-0"
                                >
                                    {copied ? <Check size={12} /> : <Copy size={12} />}
                                    {copied ? 'Copied' : 'Copy'}
                                </button>
                            </div>
                            <p className="text-[11px] text-gray-400 font-jakarta mt-1.5">
                                This link allows the consultant to complete their profile registration. It expires in 7 days.
                            </p>
                        </div>

                        <button
                            onClick={onClose}
                            className="w-full mt-5 py-3 bg-gray-100 rounded-xl text-gray-700 text-[13px] font-semibold font-jakarta hover:bg-gray-200 transition-all"
                        >
                            Close
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 pt-4 flex flex-col gap-5">
                        {/* Basic Details */}
                        <div>
                            <div className="flex items-center gap-2 mb-3">
                                <svg className="w-4 h-4 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                                <span className="text-[13px] font-bold text-[#008459] font-jakarta">Basic Details</span>
                            </div>
                            <div className="flex flex-col gap-3">
                                <div>
                                    <label className="block text-[12px] font-medium text-gray-700 font-jakarta mb-1">Full Name</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Sarah Jenkins"
                                        value={form.fullName}
                                        onChange={(e) => handleChange('fullName', e.target.value)}
                                        required
                                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-700 font-jakarta focus:outline-none focus:border-[#008459] focus:ring-2 focus:ring-[#008459]/10 transition-all placeholder-gray-300"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[12px] font-medium text-gray-700 font-jakarta mb-1">Email Address</label>
                                    <input
                                        type="email"
                                        placeholder="sarah.j@company.com"
                                        value={form.email}
                                        onChange={(e) => handleChange('email', e.target.value)}
                                        required
                                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-700 font-jakarta focus:outline-none focus:border-[#008459] focus:ring-2 focus:ring-[#008459]/10 transition-all placeholder-gray-300"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Platform Commission */}
                        <div className="bg-[#F0FBF6] border border-[#008459]/20 rounded-xl p-4">
                            <div className="flex items-center gap-2 mb-2">
                                <svg className="w-4 h-4 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <circle cx="12" cy="12" r="9" strokeWidth={2} />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4" />
                                </svg>
                                <span className="text-[13px] font-bold text-[#008459] font-jakarta">Platform Commission</span>
                            </div>
                            <div className="flex items-start justify-between gap-4">
                                <p className="text-[11px] text-gray-600 font-jakarta leading-relaxed flex-1">
                                    Set the percentage the platform retains from each transaction completed by this consultant. The average market rate is between 10% and 15%.
                                </p>
                                <div className="flex-shrink-0 text-right">
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wide font-jakarta mb-1">Percentage</p>
                                    <div className="flex items-center gap-1 border border-gray-300 bg-white rounded-lg px-3 py-1.5">
                                        <input
                                            type="number"
                                            min="0"
                                            max="100"
                                            value={form.commissionPct}
                                            onChange={(e) => handleChange('commissionPct', Number(e.target.value))}
                                            className="w-10 text-[15px] font-bold text-gray-900 font-jakarta text-center focus:outline-none"
                                        />
                                        <span className="text-[13px] text-gray-500 font-jakarta">%</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Payment Frequency + Currency */}
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[12px] font-medium text-gray-700 font-jakarta mb-1">Payment Frequency</label>
                                <select
                                    value={form.paymentFrequency}
                                    onChange={(e) => handleChange('paymentFrequency', e.target.value)}
                                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-700 font-jakarta focus:outline-none focus:border-[#008459] bg-white"
                                >
                                    {PAYMENT_FREQUENCY_OPTIONS.map((opt) => (
                                        <option key={opt}>{opt}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[12px] font-medium text-gray-700 font-jakarta mb-1">Currency</label>
                                <select
                                    value={form.currency}
                                    onChange={(e) => handleChange('currency', e.target.value)}
                                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-700 font-jakarta focus:outline-none focus:border-[#008459] bg-white"
                                >
                                    {CURRENCY_OPTIONS.map((opt) => (
                                        <option key={opt}>{opt}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Invitation Access — preview section */}
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <svg className="w-4 h-4 text-[#008459]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                                </svg>
                                <span className="text-[13px] font-bold text-[#008459] font-jakarta">Invitation Access</span>
                            </div>
                            <p className="text-[11px] text-gray-400 font-jakarta">
                                An invitation email with a registration link will be sent to the consultant's email address after submission.
                            </p>
                        </div>

                        {/* Error */}
                        {error && (
                            <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
                                <AlertCircle size={15} />
                                <span className="text-[12px] font-jakarta">{error}</span>
                            </div>
                        )}

                        {/* Actions */}
                        <div className="flex gap-2 pt-1">
                            <button
                                type="button"
                                onClick={onClose}
                                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-700 text-[13px] font-semibold font-jakarta hover:bg-gray-50 transition-all"
                            >
                                Save Draft
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="flex-1 py-3 rounded-xl bg-[#008459] text-white text-[13px] font-semibold font-jakarta hover:opacity-90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                            >
                                {submitting ? <><Loader2 size={14} className="animate-spin" /> Sending...</> : 'Add Consultant'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}

export default function UserManagement() {
    const { getToken } = useAuth();
    const [showModal, setShowModal] = useState(false);
    const [searchParams, setSearchParams] = useSearchParams();
    const [statsData, setStatsData] = useState<StatCard[]>(CONSULTATION_STATS_DEFAULT);
    const [statsLoading, setStatsLoading] = useState(false);

    type UserManagementTab = 'all' | 'consultation' | 'directory' | 'events' | 'roles';

    const resolveTabFromQuery = (tabValue: string | null): UserManagementTab => {
        if (tabValue === 'all' || tabValue === 'directory' || tabValue === 'events' || tabValue === 'roles') {
            return tabValue;
        }
        if (tabValue === 'consultation') return 'consultation';
        return 'all';
    };

    const [activeTab, setActiveTab] = useState<UserManagementTab>(() =>
        resolveTabFromQuery(searchParams.get('tab')),
    );

    useEffect(() => {
        const nextTab = resolveTabFromQuery(searchParams.get('tab'));
        setActiveTab((prevTab) => (prevTab === nextTab ? prevTab : nextTab));
    }, [searchParams]);

    // Fetch tab-specific stats
    useEffect(() => {
        if (activeTab === 'directory' || activeTab === 'events' || activeTab === 'roles') {
            setStatsData(CONSULTATION_STATS_DEFAULT);
            return;
        }
        let cancelled = false;
        const fetchStats = async () => {
            setStatsLoading(true);
            try {
                const token = await getToken();
                const tab = activeTab === 'all' ? 'all' : 'consultation';
                const res = await axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.admin.userStats}?tab=${tab}`,
                    { headers: { Authorization: `Bearer ${token}` } },
                );
                if (cancelled) return;
                const raw: any[] = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
                const cards: StatCard[] = raw.map((item: any) => {
                    const meta = STAT_ICONS[item.title] ?? { icon: BarChart2, bg: 'bg-emerald-500' };
                    return {
                        title: item.title,
                        value: item.value,
                        trend: item.trend ?? null,
                        isNegative: item.isNegative ?? false,
                        icon: meta.icon,
                        iconBg: meta.bg,
                    };
                });
                if (cards.length > 0) setStatsData(cards);
                else setStatsData(CONSULTATION_STATS_DEFAULT);
            } catch {
                if (!cancelled) setStatsData(CONSULTATION_STATS_DEFAULT);
            } finally {
                if (!cancelled) setStatsLoading(false);
            }
        };
        fetchStats();
        return () => { cancelled = true; };
    }, [activeTab]);

    const handleTabChange = (nextTab: UserManagementTab) => {
        setActiveTab(nextTab);
        if (nextTab !== 'consultation') {
            setShowModal(false);
        }
        const nextParams = new URLSearchParams(searchParams);

        if (nextTab === 'all') {
            nextParams.delete('tab');
        } else {
            nextParams.set('tab', nextTab);
        }

        setSearchParams(nextParams, { replace: true });
    };

    const renderTabContent = () => {
        if (activeTab === 'all') {
            return <AllUsersTab />;
        }

        if (activeTab === 'roles') {
            return <RolesTab />;
        }

        if (activeTab === 'consultation') {
            return <ConsultationDataTab onAddConsultant={() => setShowModal(true)} />;
        }

        if (activeTab === 'events') {
            return <EventManagementTab />;
        }

        return (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
                <div className="w-16 h-16 bg-[#F0FBF6] rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <Users className="h-8 w-8 text-[#0B9D6E]" />
                </div>
                <h3 className="text-[18px] font-bold text-gray-900 mb-2">Coming Soon</h3>
                <p className="text-[13px] text-gray-500 max-w-md mx-auto">
                    This section will be implemented next.
                </p>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans text-gray-800 pb-12">
            <DashboardNavbar />

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
                <div className="flex justify-between items-end mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 mb-1">Master User Management</h1>
                        <p className="text-gray-500 text-sm">Manage all users and companies on the platform</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    {statsData.map((stat, idx) => (
                        <div
                            key={idx}
                            className={`bg-white rounded-xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border flex items-center justify-between transition-all ${
                                stat.isNegative ? 'border-red-200' : 'border-gray-100'
                            } ${statsLoading ? 'opacity-60' : ''}`}
                        >
                            <div>
                                <p className="text-gray-500 text-xs font-medium mb-2">{stat.title}</p>
                                <h3 className="text-2xl font-bold text-gray-900 mb-2">{stat.value}</h3>
                                {stat.trend ? (
                                    <p className={`text-xs font-medium flex items-center gap-1 ${
                                        stat.isNegative ? 'text-red-500' : 'text-emerald-600'
                                    }`}>
                                        <span>{stat.isNegative ? '↓' : '↑'}</span>
                                        {stat.trend} <span className="text-gray-400 font-normal">vs last month</span>
                                    </p>
                                ) : null}
                            </div>
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${stat.iconBg} text-white`}>
                                <stat.icon size={20} strokeWidth={2.5} />
                            </div>
                        </div>
                    ))}
                </div>

                <div className="w-full overflow-x-auto mb-6 pb-2">
                    <div className="inline-flex bg-white rounded-full p-1 shadow-sm border border-gray-100 min-w-max">
                    <button
                        onClick={() => handleTabChange('all')}
                        className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${
                            activeTab === 'all' ? 'bg-[#0B9D6E] text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        All User
                    </button>
                    <button
                        onClick={() => handleTabChange('consultation')}
                        className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${
                            activeTab === 'consultation'
                                ? 'bg-[#0B9D6E] text-white shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        Consultant data
                    </button>
                    <button
                        onClick={() => handleTabChange('events')}
                        className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${
                            activeTab === 'events'
                                ? 'bg-[#0B9D6E] text-white shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        Event Management
                    </button>
                    <button
                        onClick={() => handleTabChange('directory')}
                        className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${
                            activeTab === 'directory'
                                ? 'bg-[#0B9D6E] text-white shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        Company Directory
                    </button>
                    <button
                        onClick={() => handleTabChange('roles')}
                        className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${
                            activeTab === 'roles'
                                ? 'bg-[#0B9D6E] text-white shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        Roles
                    </button>
                </div>
                </div>

                {renderTabContent()}
            </main>

            {showModal && <AddConsultantModal onClose={() => setShowModal(false)} />}
        </div>
    );
}

