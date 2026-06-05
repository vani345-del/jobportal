import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { API_BASE_URL, API_ENDPOINTS } from '../../../../config/api';
import { Rocket, Clock, UserCheck, ChevronRight } from 'lucide-react';

type RequestStatus = 'pending_payment' | 'pending_assignment' | 'assigned' | 'completed' | 'cancelled';

interface SelfMarketingRequest {
    id: number;
    request_status: RequestStatus;
    plan: string | null;
    created_at: string;
    subscription_start_date?: string | null;
    payment_date?: string | null;
    subscription_end_date?: string | null;
    agent?: {
        first_name: string;
        last_name: string;
        avatar: string | null;
    } | null;
}

export default function SelfMarketingStatusBanner() {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const [request, setRequest] = useState<SelfMarketingRequest | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let mounted = true;

        const fetchRequest = async () => {
            try {
                const token = await getToken();
                if (!token) return;
                const res = await axios.get(
                    `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.myRequest}`,
                    { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
                );
                const data = (res.data as any)?.data ?? res.data;
                if (mounted && data) {
                    setRequest(data);
                }
            } catch {
                /* no active request — silent */
            } finally {
                if (mounted) setLoading(false);
            }
        };

        fetchRequest();
        return () => { mounted = false; };
    }, []);

    if (loading || !request) return null;
    if (request.request_status === 'completed' || request.request_status === 'cancelled') return null;

    const startSource = request.subscription_start_date || request.payment_date || request.created_at;
    if (startSource) {
        const start = new Date(startSource).getTime();
        const end = request.subscription_end_date 
            ? new Date(request.subscription_end_date).getTime() 
            : start + 30 * 24 * 60 * 60 * 1000;
        if (Date.now() >= end) return null;
    }

    const isPending = request.request_status === 'pending_assignment';
    const isAssigned = request.request_status === 'assigned';
    const agentName = request.agent
        ? `${request.agent.first_name} ${request.agent.last_name}`
        : null;

    return (
        <div
            className={`w-full rounded-2xl overflow-hidden border cursor-pointer transition-all hover:shadow-md ${
                isPending
                    ? 'bg-[#FFF8E1] border-[#FFD700]/40'
                    : 'bg-[#E8F7F0] border-[#00A16A]/30'
            }`}
            onClick={() =>
                navigate(isAssigned ? '/self-marketing/dashboard' : '/self-marketing')
            }
        >
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-5 md:p-6">
                <div className="shrink-0">
                    {isAssigned && request.agent?.avatar ? (
                        <img
                            src={request.agent.avatar}
                            alt={agentName || 'Agent'}
                            className="w-16 h-16 rounded-full object-cover border-4 border-emerald-300"
                        />
                    ) : (
                        <div className={`w-16 h-16 rounded-full flex items-center justify-center ${isPending ? 'bg-amber-100' : 'bg-emerald-100'}`}>
                            {isPending ? (
                                <Clock size={28} className="text-amber-500" />
                            ) : (
                                <Rocket size={28} className="text-emerald-600" />
                            )}
                        </div>
                    )}
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isPending
                                ? 'bg-amber-100 text-amber-700 border-amber-300'
                                : 'bg-emerald-100 text-emerald-700 border-emerald-300'
                        }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${isPending ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'}`} />
                            {isPending ? 'ASSIGNING AGENT' : 'AGENT ACTIVE'}
                        </span>
                        {request.plan && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/60 text-slate-600 border border-slate-200">
                                {request.plan.charAt(0).toUpperCase() + request.plan.slice(1)} Plan
                            </span>
                        )}
                    </div>

                    {isPending ? (
                        <>
                            <h3 className="font-bold text-slate-800 text-base">Your Self-Marketing Agent is Being Assigned</h3>
                            <p className="text-sm text-slate-500 mt-0.5">
                                Our team is pairing you with the best agent. This usually takes less than 24 hours.
                            </p>
                        </>
                    ) : (
                        <>
                            <h3 className="font-bold text-slate-800 text-base">
                                {agentName ? `${agentName} is working on your applications` : 'Your agent is actively applying for you'}
                            </h3>
                            <p className="text-sm text-slate-500 mt-0.5 flex items-center gap-1.5">
                                <UserCheck size={13} className="text-emerald-500" />
                                Click to view your application dashboard & analytics
                            </p>
                        </>
                    )}
                </div>

                <div className="flex-shrink-0">
                    <button className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                        isPending
                            ? 'bg-amber-100 hover:bg-amber-200 text-amber-700'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}>
                        {isPending ? 'View Status' : 'Open Dashboard'}
                        <ChevronRight size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
}
