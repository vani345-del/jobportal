import { useRef, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import logo from '../../assets/logo.png';
import { API_BASE_URL, API_ENDPOINTS } from '../../config/api';
import { uploadSelfMarketingFile } from '../resources/services/cloudinaryService';
import { ArrowRight, BriefcaseBusiness, CheckCircle2, FileText, Github, Linkedin, Loader2, ShieldCheck, UploadCloud, X } from 'lucide-react';

const PLAN_ID = 'self_marketing_400';
const PLAN_PRICE_USD = 400;

type CreateOrderResponse = {
    data?: {
        redirectUrl?: string;
        orderId?: string;
    };
    redirectUrl?: string;
    orderId?: string;
};

const isDomainOrSubdomain = (hostname: string, domain: string): boolean => {
    return hostname === domain || hostname.endsWith(`.${domain}`);
};

const validateOptionalProfileUrl = (
    value: string,
    expectedDomain: string,
    label: string,
): { normalizedValue?: string; error?: string } => {
    const trimmed = value.trim();
    if (!trimmed) {
        return {};
    }

    let parsed: URL;
    try {
        parsed = new URL(trimmed);
    } catch {
        return { error: `${label} must be a valid URL including https://` };
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { error: `${label} must start with http:// or https://` };
    }

    if (!isDomainOrSubdomain(parsed.hostname.toLowerCase(), expectedDomain)) {
        return { error: `${label} must be a ${expectedDomain} URL` };
    }

    return { normalizedValue: parsed.toString() };
};

const getErrorMessage = (error: unknown, fallback: string): string => {
    if (axios.isAxiosError(error)) {
        const apiMessage = error.response?.data?.message;
        if (Array.isArray(apiMessage)) {
            const joined = apiMessage
                .filter((item): item is string => typeof item === 'string')
                .join('. ');
            if (joined) {
                return joined;
            }
        }
        if (typeof apiMessage === 'string' && apiMessage.trim()) {
            return apiMessage;
        }
    }

    if (error instanceof Error && error.message.trim()) {
        return error.message;
    }

    return fallback;
};

export default function SelfMarketingCheckout() {
    const { getToken } = useAuth();

    const plan = PLAN_ID;
    const price = PLAN_PRICE_USD;

    // Uploaded Cloudinary URLs (set after successful upload)
    const [resumeUrl, setResumeUrl] = useState('');
    const [coverLetterUrl, setCoverLetterUrl] = useState('');
    // File names shown in UI
    const [resumeFileName, setResumeFileName] = useState('');
    const [coverLetterFileName, setCoverLetterFileName] = useState('');
    // Per-field upload loading state
    const [resumeUploading, setResumeUploading] = useState(false);
    const [coverLetterUploading, setCoverLetterUploading] = useState(false);
    const [resumeUploadError, setResumeUploadError] = useState('');
    const [coverLetterUploadError, setCoverLetterUploadError] = useState('');

    const [linkedin, setLinkedin] = useState('');
    const [github, setGithub] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const resumeInputRef = useRef<HTMLInputElement>(null);
    const coverLetterInputRef = useRef<HTMLInputElement>(null);

    const origin = window.location.origin;

    const handleResumeSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setResumeUploadError('');
        setResumeUploading(true);
        try {
            const url = await uploadSelfMarketingFile(file, 'resume');
            setResumeUrl(url);
            setResumeFileName(file.name);
        } catch (err: unknown) {
            setResumeUploadError(getErrorMessage(err, 'Upload failed. Please try again.'));
            setResumeUrl('');
            setResumeFileName('');
        } finally {
            setResumeUploading(false);
            // Reset so the same file can be re-selected
            e.target.value = '';
        }
    };

    const handleCoverLetterSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setCoverLetterUploadError('');
        setCoverLetterUploading(true);
        try {
            const url = await uploadSelfMarketingFile(file, 'cover-letter');
            setCoverLetterUrl(url);
            setCoverLetterFileName(file.name);
        } catch (err: unknown) {
            setCoverLetterUploadError(getErrorMessage(err, 'Upload failed. Please try again.'));
            setCoverLetterUrl('');
            setCoverLetterFileName('');
        } finally {
            setCoverLetterUploading(false);
            e.target.value = '';
        }
    };

    const handleCheckout = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!resumeUrl) {
            setError('Please upload your resume before continuing.');
            return;
        }

        const linkedinValidation = validateOptionalProfileUrl(
            linkedin,
            'linkedin.com',
            'LinkedIn URL',
        );
        if (linkedinValidation.error) {
            setError(linkedinValidation.error);
            return;
        }

        const githubValidation = validateOptionalProfileUrl(
            github,
            'github.com',
            'GitHub URL',
        );
        if (githubValidation.error) {
            setError(githubValidation.error);
            return;
        }

        setLoading(true);
        try {
            const token = await getToken();
            // Step 1: Create a payment order — returns { provider, orderId, redirectUrl, amount, currency }
            const orderRes = await axios.post(
                `${API_BASE_URL}${API_ENDPOINTS.selfMarketing.createOrder}`,
                { plan, origin },
                { headers: { Authorization: `Bearer ${token}` }, withCredentials: true },
            );
            const orderData = orderRes.data as CreateOrderResponse;
            // Backend returns `redirectUrl` (Stripe checkout URL) and `orderId` (Stripe session ID)
            const checkoutUrl: string | undefined = orderData.data?.redirectUrl ?? orderData.redirectUrl;
            const sessionId: string | undefined = orderData.data?.orderId ?? orderData.orderId;

            if (!checkoutUrl) {
                setError('Could not create checkout session. Please try again.');
                setLoading(false);
                return;
            }

            // Store form data to use after payment callback
            sessionStorage.setItem('sm_verifyPayload', JSON.stringify({
                plan,
                amount_cents: price * 100,
                resume_url: resumeUrl,
                cover_letter_url: coverLetterUrl || undefined,
                linkedin: linkedinValidation.normalizedValue || undefined,
                github: githubValidation.normalizedValue || undefined,
                session_id: sessionId,
            }));

            // Redirect to Stripe
            window.location.href = checkoutUrl;
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Something went wrong. Please try again.'));
            setLoading(false);
        }
    };


    return (
        <div className="min-h-screen bg-[#ECEBDE] text-[#0F172A]">
            <div className="grid min-h-[calc(100vh-44px)] lg:grid-cols-[400px_1fr]">
                <aside className="bg-[#020617] px-8 py-10 lg:py-12 text-white flex flex-col">
                    <img src={logo} alt="CareerPanda" className="h-11 w-auto object-contain" />

                    <div className="mt-10">
                        <h1 className="text-[2rem] font-black tracking-[-0.03em] leading-tight">Self-Marketing Agent</h1>
                        <p className="mt-2 text-sm text-slate-300">
                            Accelerate your search with our elite automation suite.
                        </p>
                    </div>

                    <div className="mt-8 space-y-4">
                        <div className="rounded-xl bg-[#0B1227] border border-[#121E3B] p-4">
                            <p className="text-sm font-semibold flex items-center gap-2"><ShieldCheck size={15} className="text-emerald-400" /> Panda Outreach</p>
                            <p className="text-xs text-slate-400 mt-1">Personalized cold-emailing to hiring managers.</p>
                        </div>
                        <div className="rounded-xl bg-[#0B1227] border border-[#121E3B] p-4">
                            <p className="text-sm font-semibold flex items-center gap-2"><BriefcaseBusiness size={15} className="text-emerald-400" /> Auto-Apply</p>
                            <p className="text-xs text-slate-400 mt-1">Up to 200 tailored applications monthly.</p>
                        </div>
                        <div className="rounded-xl bg-[#0B1227] border border-[#121E3B] p-4">
                            <p className="text-sm font-semibold flex items-center gap-2"><FileText size={15} className="text-emerald-400" /> Resume Tuning</p>
                            <p className="text-xs text-slate-400 mt-1">Real-time optimization for every single job.</p>
                        </div>
                        <div className="rounded-xl bg-[#0B1227] border border-[#121E3B] p-4">
                            <p className="text-sm font-semibold flex items-center gap-2"><CheckCircle2 size={15} className="text-emerald-400" /> Track Dashboard</p>
                            <p className="text-xs text-slate-400 mt-1">Live metrics on clicks, replies, and interviews.</p>
                        </div>
                    </div>

                    <div className="mt-8 border-t border-[#19233F] pt-5">
                        <p className="text-[11px] tracking-[0.18em] uppercase text-slate-400">Total Investment</p>
                        <div className="mt-2 flex items-end gap-1">
                            <span className="text-[3rem] leading-none font-black">$400</span>
                            <span className="text-slate-400 pb-1">/mo</span>
                        </div>
                        <span className="mt-2 inline-flex rounded-full bg-[#11372A] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#4ADE80]">
                            Cancel Anytime
                        </span>
                    </div>

                    <div className="mt-8 rounded-2xl bg-[#0B1227] border border-[#1A2A4E] p-4 text-sm text-slate-300">
                        <p className="italic">"The best investment in my career. The cover letters were perfectly tailored."</p>
                        <p className="mt-4 text-xs text-slate-400">Sarah Jenkins · Software Engineer at TechFlow</p>
                    </div>

                    <p className="mt-auto pt-8 text-[11px] text-slate-500">© 2024 CareerPanda. All rights reserved.</p>
                </aside>

                <section className="px-4 sm:px-8 lg:px-14 py-10 lg:py-12">
                    <div className="mx-auto max-w-[760px]">
                        <h2 className="text-4xl font-black tracking-[-0.03em] text-[#1F2937]">Profile Setup</h2>
                        <p className="mt-2 text-[#64748B]">Add your job-search assets so your agent can start with the right context.</p>

                        <form onSubmit={handleCheckout} className="mt-8 space-y-6">
                            <div className="rounded-2xl border border-[#D5D9E1] bg-[#F3F5F8] p-5">
                                <div className="mb-3 flex items-center gap-2 text-[#1F2937]">
                                    <UploadCloud size={16} className="text-[#10B981]" />
                                    <p className="text-sm font-bold">Career Asset Setup</p>
                                </div>
                                <p className="text-xs text-[#64748B] mb-4">Upload your resume and cover letter (PDF, DOC, or DOCX). Files are securely stored.</p>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    {/* ── Resume Upload ── */}
                                    <div className="rounded-xl border border-dashed border-[#BFC6D4] bg-white p-3">
                                        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#1F2937]">
                                            <FileText size={14} className="text-[#64748B]" />
                                            Resume <span className="text-red-500">*</span>
                                        </div>
                                        <input
                                            ref={resumeInputRef}
                                            type="file"
                                            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                            className="hidden"
                                            onChange={handleResumeSelect}
                                        />
                                        {resumeUrl ? (
                                            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2">
                                                <CheckCircle2 size={14} className="text-emerald-500 flex-shrink-0" />
                                                <span className="text-xs text-emerald-700 truncate flex-1">{resumeFileName}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => { setResumeUrl(''); setResumeFileName(''); }}
                                                    className="text-slate-400 hover:text-red-500 flex-shrink-0"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => resumeInputRef.current?.click()}
                                                disabled={resumeUploading}
                                                className="w-full flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#BFC6D4] px-3 py-3 text-xs text-[#64748B] hover:border-emerald-400 hover:text-emerald-600 transition-colors disabled:opacity-60"
                                            >
                                                {resumeUploading ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                                                {resumeUploading ? 'Uploading…' : 'Click to upload'}
                                            </button>
                                        )}
                                        {resumeUploadError && (
                                            <p className="mt-1 text-[10px] text-red-500">{resumeUploadError}</p>
                                        )}
                                    </div>

                                    {/* ── Cover Letter Upload ── */}
                                    <div className="rounded-xl border border-dashed border-[#BFC6D4] bg-white p-3">
                                        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#1F2937]">
                                            <FileText size={14} className="text-[#64748B]" />
                                            Cover Letter <span className="text-[#94A3B8] font-normal">(optional)</span>
                                        </div>
                                        <input
                                            ref={coverLetterInputRef}
                                            type="file"
                                            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                            className="hidden"
                                            onChange={handleCoverLetterSelect}
                                        />
                                        {coverLetterUrl ? (
                                            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2">
                                                <CheckCircle2 size={14} className="text-emerald-500 flex-shrink-0" />
                                                <span className="text-xs text-emerald-700 truncate flex-1">{coverLetterFileName}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => { setCoverLetterUrl(''); setCoverLetterFileName(''); }}
                                                    className="text-slate-400 hover:text-red-500 flex-shrink-0"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => coverLetterInputRef.current?.click()}
                                                disabled={coverLetterUploading}
                                                className="w-full flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#BFC6D4] px-3 py-3 text-xs text-[#64748B] hover:border-emerald-400 hover:text-emerald-600 transition-colors disabled:opacity-60"
                                            >
                                                {coverLetterUploading ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                                                {coverLetterUploading ? 'Uploading…' : 'Click to upload'}
                                            </button>
                                        )}
                                        {coverLetterUploadError && (
                                            <p className="mt-1 text-[10px] text-red-500">{coverLetterUploadError}</p>
                                        )}
                                    </div>
                                </div>

                                <div className="mt-3 rounded-xl bg-white p-3 border border-[#D5D9E1]">
                                    <label className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#64748B] flex items-center gap-2"><Linkedin size={12} /> LinkedIn URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://linkedin.com/in/username"
                                        value={linkedin}
                                        onChange={(e) => setLinkedin(e.target.value)}
                                        className="mt-1 w-full rounded-lg border border-[#D5D9E1] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                                    />
                                </div>

                                <div className="mt-3 rounded-xl bg-white p-3 border border-[#D5D9E1]">
                                    <label className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#64748B] flex items-center gap-2"><Github size={12} /> Github URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://github.com/username"
                                        value={github}
                                        onChange={(e) => setGithub(e.target.value)}
                                        className="mt-1 w-full rounded-lg border border-[#D5D9E1] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                                    />
                                </div>
                            </div>

                            {error && (
                                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                                    <X size={16} className="flex-shrink-0 mt-0.5" />
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={loading || resumeUploading || coverLetterUploading}
                                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0D8E53] to-[#14B66A] px-7 py-4 text-base font-bold text-white shadow-[0_16px_30px_rgba(17,163,92,0.25)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
                            >
                                {loading ? (
                                    <><Loader2 size={20} className="animate-spin" /> Processing...</>
                                ) : (
                                    <>Continue <ArrowRight size={18} /></>
                                )}
                            </button>
                        </form>
                    </div>
                </section>
            </div>

            <footer className="h-11 border-t border-[#D5D9E1] bg-[#F8FAFC] px-4 sm:px-8 flex items-center justify-between text-[11px] text-[#667085]">
                <span>© 2024 CareerPanda. All rights reserved.</span>
                <div className="flex items-center gap-4">
                    <span>Terms of Service</span>
                    <span>Privacy Policy</span>
                    <span>Contact Support</span>
                </div>
            </footer>
        </div>
    );
}
