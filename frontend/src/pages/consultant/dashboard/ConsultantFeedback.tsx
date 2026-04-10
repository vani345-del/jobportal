import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    ChevronLeft,
    Loader2,
    MessageSquareReply,
    Quote,
    Star,
    X,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../config/api';
import { formatUtcToLocal } from '../../../lib/dateTime';

interface ConsultantReview {
    id: number;
    rating: number;
    feedback: string;
    response: string | null;
    responded_on: string | null;
    created_on: string;
    user: {
        first_name?: string;
        last_name?: string;
        avatar?: string;
    };
    consultation: {
        id: number;
        scheduled_at: string;
        service?: {
            service?: string;
            title?: string;
        };
    };
}

const getInitial = (name?: string) => {
    const value = String(name || '').trim();
    return value ? value.charAt(0).toUpperCase() : 'S';
};

export default function ConsultantFeedback() {
    const { getToken } = useAuth();
    const [searchParams] = useSearchParams();
    const bookingId = searchParams.get('bookingId');

    const [loading, setLoading] = useState(true);
    const [reviews, setReviews] = useState<ConsultantReview[]>([]);
    const [selectedReviewId, setSelectedReviewId] = useState<number | null>(null);
    const [responseOpen, setResponseOpen] = useState(false);
    const [responseText, setResponseText] = useState('');
    const [responseLoading, setResponseLoading] = useState(false);
    const [responseError, setResponseError] = useState('');

    const fetchReviews = useCallback(async () => {
        setLoading(true);
        try {
            const token = await getToken();
            if (!token) {
                setLoading(false);
                return;
            }

            const res = await axios.get(getApiUrl('/api/consultations/consultant/feedback'), {
                headers: { Authorization: `Bearer ${token}` },
            });

            const rows = Array.isArray(res.data) ? (res.data as ConsultantReview[]) : [];
            setReviews(rows);

            const bookingIdNumber = Number(bookingId || 0);
            if (bookingIdNumber > 0) {
                const match = rows.find((review) => Number(review.consultation?.id) === bookingIdNumber);
                if (match) {
                    setSelectedReviewId(match.id);
                } else if (rows.length > 0) {
                    setSelectedReviewId(rows[0].id);
                } else {
                    setSelectedReviewId(null);
                }
            } else if (rows.length > 0) {
                setSelectedReviewId((prev) => {
                    if (prev && rows.some((review) => review.id === prev)) {
                        return prev;
                    }
                    return rows[0].id;
                });
            } else {
                setSelectedReviewId(null);
            }
        } catch (error) {
            console.error('[ConsultantFeedback] failed to load feedback', error);
            setReviews([]);
            setSelectedReviewId(null);
        } finally {
            setLoading(false);
        }
    }, [bookingId, getToken]);

    useEffect(() => {
        fetchReviews();
    }, [fetchReviews]);

    const selectedReview = useMemo(() => {
        if (!selectedReviewId) return null;
        return reviews.find((review) => review.id === selectedReviewId) || null;
    }, [reviews, selectedReviewId]);

    const openResponseModal = () => {
        if (!selectedReview) return;
        setResponseText(selectedReview.response || '');
        setResponseError('');
        setResponseOpen(true);
    };

    const submitResponse = async () => {
        if (!selectedReview) return;

        const trimmed = responseText.trim();
        if (!trimmed) {
            setResponseError('Response is required.');
            return;
        }

        setResponseLoading(true);
        setResponseError('');

        try {
            const token = await getToken();
            if (!token) {
                setResponseError('Unable to authenticate your request.');
                setResponseLoading(false);
                return;
            }

            await axios.patch(
                getApiUrl(`/api/consultations/consultant/feedback/${selectedReview.id}/respond`),
                { response: trimmed },
                {
                    headers: { Authorization: `Bearer ${token}` },
                },
            );

            await fetchReviews();
            setResponseOpen(false);
        } catch (err: any) {
            console.error('[ConsultantFeedback] failed to respond', err);
            setResponseError(err?.response?.data?.message || 'Unable to save your response.');
        } finally {
            setResponseLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F5F6EF]">
                <DashboardNavbar />
                <div className="h-[70vh] flex items-center justify-center">
                    <Loader2 className="w-9 h-9 animate-spin text-[#008459]" />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F5F6EF] pb-10">
            <DashboardNavbar />

            <main className="max-w-330 mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <Link
                    to="/consultant/profile/dashboard"
                    className="inline-flex items-center gap-1 text-[#008459] font-semibold text-sm mb-5"
                >
                    <ChevronLeft className="w-4 h-4" />
                    Back to Dashboard
                </Link>

                <div className="mb-6">
                    <h1 className="text-3xl font-bold text-slate-900">Consultant Feedback</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Review student comments and respond directly from this panel.
                    </p>
                </div>

                {reviews.length === 0 ? (
                    <div className="bg-white border border-slate-100 rounded-2xl p-10 text-center">
                        <Quote className="w-10 h-10 mx-auto text-slate-300 mb-3" />
                        <h2 className="text-2xl font-bold text-slate-900 mb-2">No feedback yet</h2>
                        <p className="text-slate-500">Your student feedback will appear here after completed sessions.</p>
                    </div>
                ) : (
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <aside className="lg:col-span-4 xl:col-span-3 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                                <h2 className="font-bold text-slate-900">Recent Reviews</h2>
                                <span className="text-[10px] px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold uppercase tracking-wide">
                                    {reviews.length}
                                </span>
                            </div>

                            <div className="divide-y divide-slate-100 max-h-170 overflow-y-auto">
                                {reviews.map((review) => {
                                    const selected = review.id === selectedReviewId;
                                    const userName = `${review.user?.first_name || ''} ${review.user?.last_name || ''}`.trim() || 'Student';

                                    return (
                                        <button
                                            type="button"
                                            key={review.id}
                                            onClick={() => setSelectedReviewId(review.id)}
                                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                                                selected ? 'bg-slate-50 border-l-4 border-[#008459]' : ''
                                            }`}
                                        >
                                            <div className="flex items-start gap-3">
                                                {review.user?.avatar ? (
                                                    <img
                                                        src={review.user.avatar}
                                                        alt={userName}
                                                        className="w-10 h-10 rounded-xl object-cover border border-slate-100"
                                                    />
                                                ) : (
                                                    <div className="w-10 h-10 rounded-xl border border-slate-100 bg-emerald-100 text-emerald-700 font-bold text-sm flex items-center justify-center">
                                                        {getInitial(review.user?.first_name || userName)}
                                                    </div>
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className="font-semibold text-sm text-slate-900 truncate">{userName}</p>
                                                        <p className="text-[10px] text-slate-400 shrink-0">
                                                            {formatUtcToLocal(review.created_on, { format: 'MMM D, YYYY', fallback: '' })}
                                                        </p>
                                                    </div>

                                                    <p className="text-xs text-slate-500 truncate mt-0.5">
                                                        {review.feedback || 'No message provided'}
                                                    </p>

                                                    <div className="flex items-center gap-0.5 mt-1.5">
                                                        {Array.from({ length: 5 }).map((_, index) => (
                                                            <Star
                                                                key={`${review.id}-${index}`}
                                                                className={
                                                                    index < Math.round(Number(review.rating || 0))
                                                                        ? 'w-3.5 h-3.5 text-emerald-600'
                                                                        : 'w-3.5 h-3.5 text-slate-200'
                                                                }
                                                                fill={
                                                                    index < Math.round(Number(review.rating || 0))
                                                                        ? '#059669'
                                                                        : 'none'
                                                                }
                                                            />
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </aside>

                        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
                            {selectedReview && (
                                <>
                                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
                                        <div className="flex items-center gap-4">
                                            {selectedReview.user?.avatar ? (
                                                <img
                                                    src={selectedReview.user.avatar}
                                                    alt="Student"
                                                    className="w-20 h-20 rounded-2xl object-cover border border-slate-100"
                                                />
                                            ) : (
                                                <div className="w-20 h-20 rounded-2xl border border-slate-100 bg-emerald-100 text-emerald-700 font-bold text-2xl flex items-center justify-center">
                                                    {getInitial(selectedReview.user?.first_name)}
                                                </div>
                                            )}
                                            <div>
                                                <h3 className="text-2xl font-bold text-slate-900">
                                                    {`${selectedReview.user?.first_name || ''} ${selectedReview.user?.last_name || ''}`.trim() || 'Student'}
                                                </h3>
                                                <p className="text-sm text-slate-500 mt-0.5">
                                                    Booking ID #{selectedReview.consultation?.id}
                                                </p>
                                                <p className="text-sm font-semibold text-emerald-700 mt-2">
                                                    {selectedReview.consultation?.service?.service ||
                                                        selectedReview.consultation?.service?.title ||
                                                        'Consultation'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-emerald-100 bg-emerald-50 self-start">
                                            <span className="text-lg font-bold text-emerald-700">
                                                {Number(selectedReview.rating || 0).toFixed(1)}
                                            </span>
                                            <Star className="w-5 h-5 text-emerald-600" fill="#059669" />
                                        </div>
                                    </div>

                                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
                                        <div className="flex items-center gap-2 mb-4">
                                            <Quote className="w-5 h-5 text-[#008459]" />
                                            <h4 className="font-bold text-slate-900">Student Feedback</h4>
                                        </div>

                                        <p className="text-slate-700 leading-relaxed text-[15px]">
                                            "{selectedReview.feedback || 'No written feedback provided.'}"
                                        </p>

                                        {selectedReview.response && (
                                            <div className="mt-6 rounded-2xl bg-emerald-50 border border-emerald-100 p-4">
                                                <p className="text-[11px] uppercase tracking-wide font-bold text-emerald-700 mb-1">
                                                    Your Response
                                                </p>
                                                <p className="text-sm text-emerald-900 whitespace-pre-wrap">
                                                    {selectedReview.response}
                                                </p>
                                                {selectedReview.responded_on && (
                                                    <p className="text-[11px] text-emerald-700 mt-2">
                                                        Responded on {formatUtcToLocal(selectedReview.responded_on, { format: 'MMM D, YYYY, hh:mm A', fallback: '' })}
                                                    </p>
                                                )}
                                            </div>
                                        )}

                                        <div className="mt-8 pt-5 border-t border-slate-100 flex justify-end">
                                            <button
                                                type="button"
                                                onClick={openResponseModal}
                                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#008459] text-white text-sm font-bold hover:bg-[#006f4a]"
                                            >
                                                <MessageSquareReply className="w-4 h-4" />
                                                {selectedReview.response ? 'Edit Response' : 'Respond'}
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </section>
                )}
            </main>

            {responseOpen && selectedReview && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] p-4 flex items-center justify-center">
                    <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-xl font-bold text-slate-900">Respond to Feedback</h3>
                            <button
                                type="button"
                                onClick={() => setResponseOpen(false)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <p className="text-sm text-slate-500 mb-4">
                            Write a thoughtful response to the student review.
                        </p>

                        <textarea
                            value={responseText}
                            onChange={(e) => setResponseText(e.target.value)}
                            placeholder="Type your response..."
                            className="w-full h-32 rounded-xl border border-slate-200 p-3 text-sm outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-300"
                        />

                        {responseError && (
                            <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2 mt-3">
                                {responseError}
                            </div>
                        )}

                        <div className="flex gap-3 mt-5">
                            <button
                                type="button"
                                onClick={() => setResponseOpen(false)}
                                className="flex-1 rounded-xl border border-slate-200 py-3 font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={submitResponse}
                                disabled={responseLoading}
                                className="flex-1 rounded-xl bg-[#008459] text-white py-3 font-semibold hover:bg-[#006f4a] disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {responseLoading ? 'Saving...' : 'Save Response'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
