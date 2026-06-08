
import { useState } from "react";
import {
    Bookmark,
    MapPin,
    Briefcase,
    ArrowRight,
    Users,
    ExternalLink,
} from "lucide-react";
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch, RootState } from '../../../store';
import { createJobTracking, ensureJobTracking, updateJobStatus, selectMyJobs } from '../../../store/slices/myJobsSlice';
import { ConfirmationPopup } from '../../../pages/job-seeker/my-jobs/components/ConfirmationPopup';
import type { Company } from "../../../store/slices/companiesSlice";
import type { DashboardCompany } from "../../../pages/job-seeker/dashboard/types";
import { normalizeLogoUrl } from '../../../lib/logoUrl';
import { useToast } from '../../../context/ToastContext';
import { encodeId } from '../../../utils/idEncoder';
import CompanyLogo from '../../common/CompanyLogo';

// We can import the Job interface from the old component for now, or redefine it here 
// to avoid circular dependency if we delete the old one.
// Let's redefine it to be self-contained.
export interface Job {
    id: string;
    role: string;
    company: string;
    logo: string;
    location: string;
    type: string;
    salary: string;
    experience?: string; // Optional as not all jobs might have it
    posted: string;
    tags?: string[]; // Optional
    featured?: boolean;
}

type EntityData = Company | DashboardCompany;

type EntityCardProps =
    | { type: 'company'; data: EntityData; layout?: 'row' | 'column' }
    | { type: 'job'; data: Job; layout?: 'row' | 'column' };

// Standalone functional job column card with apply logic
function JobColumnCard({ jobData, logo, name }: { jobData: Job; logo: string | null | undefined; name: string | undefined }) {
    const dispatch = useDispatch<AppDispatch>();
    const myJobs = useSelector(selectMyJobs);
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [isApplying, setIsApplying] = useState(false);
    const [logoFailed, setLogoFailed] = useState(false);
    const safeLogo = normalizeLogoUrl(logo);
    const agentManaged = useSelector((state: RootState) => state.agentManaged);

    const jobLink = (jobData as any).jobLink || (jobData as any).job_link || '';
    const jobApiId = (jobData as any).api_job_id || (jobData as any).apiJobId || '';
    const jobTitle = jobData.role || '';
    const companyName = typeof jobData.company === 'string' ? jobData.company : '';

    const getTrackedJob = (jobsList = myJobs) => jobsList.find(j => {
        if (jobApiId && j.apiJobId && j.apiJobId === jobApiId) return true;
        if (jobLink && j.jobLink && j.jobLink === jobLink) return true;
        if (j.jobTitle === jobTitle && j.companyName === companyName) return true;
        return false;
    });

    const handleCardClick = () => {
        if (showConfirmation) return;
        const id = (jobData as any)._rawId || (jobData as any).id;
        if (id) {
            window.scrollTo(0, 0);
            navigate(`/jobs/${encodeId(id)}`);
        }
    };

    const handleApply = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        if (jobLink) {
            window.open(jobLink, '_blank', 'noopener,noreferrer');
        }
        setShowConfirmation(true);
    };

    const handleConfirmed = async () => {
        if (isApplying) return;
        setIsApplying(true);
        try {
            const token = await getToken();
            if (!token) { showToast('Authentication required', 'error'); return; }
            const trackedJob = getTrackedJob();
            if (trackedJob) {
                await dispatch(updateJobStatus({ jobId: trackedJob.id, status: 'applied', token })).unwrap();
            } else {
                const newTracking = await dispatch(ensureJobTracking({ jobId: (jobData as any)._rawId || (jobData as any).id, token })).unwrap();
                if (!newTracking.applied) {
                    await dispatch(updateJobStatus({ jobId: newTracking.id, status: 'applied', token })).unwrap();
                }
            }
            showToast('Application recorded!', 'success');
        } catch (err: any) {
            showToast(err?.message || 'Failed to record application', 'error');
        } finally {
            setIsApplying(false);
            setShowConfirmation(false);
        }
    };

    return (
        <div
            onClick={handleCardClick}
            className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all h-full flex flex-col group cursor-pointer"
        >            <div className="flex justify-between items-start mb-4">
                <CompanyLogo logoUrl={safeLogo} companyName={name || jobData.company || 'Company'} size="md" className="border border-gray-100 shadow-sm" />
                {jobData.posted && (
                    <span className="text-[10px] font-bold text-[#059669] bg-[#ECFDF5] px-2 py-1 rounded-full">{jobData.posted}</span>
                )}
            </div>

            <div className="mb-4">
                <h3 className="font-bold text-gray-900 text-lg mb-1 line-clamp-1" title={name}>{name}</h3>
                <p className="text-sm text-gray-500 font-medium mb-3">{jobData.company}</p>
                <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-600 bg-gray-50 px-2 py-1 rounded border border-gray-100">
                        <MapPin size={10} className="text-gray-400" /> {jobData.location}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-600 bg-gray-50 px-2 py-1 rounded border border-gray-100">
                        <Briefcase size={10} className="text-gray-400" /> {jobData.type}
                    </span>
                </div>
            </div>

            <div className="mt-auto pt-4 border-t border-gray-50">
                <div className="flex justify-between items-center mb-3">
                    <span className="text-xs font-bold text-gray-400 uppercase">Salary</span>
                    <span className="text-sm font-bold text-gray-900">
                        {jobData.salary
                            ? <>{jobData.salary}<span className="text-xs text-gray-400 font-normal">/yr</span></>
                            : <span className="text-gray-400 font-normal">Not specified</span>
                        }
                    </span>
                </div>
                <button
                    onClick={handleApply}
                    className={`w-full py-2.5 rounded-xl text-sm font-extrabold transition-all flex items-center justify-center gap-2 shadow-sm ${agentManaged?.isManagedByAgent ? 'bg-gray-400 cursor-not-allowed text-white opacity-70' : 'text-white'}`}
                    style={agentManaged?.isManagedByAgent ? {} : { background: '#EE9413' }}
                >
                    {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Apply Now'} {!agentManaged?.isManagedByAgent && <ExternalLink size={14} />}
                </button>
            </div>

            {showConfirmation && (
                <div onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                    <ConfirmationPopup
                        message="Please confirm that you have submitted your application on the company's website."
                        onConfirm={handleConfirmed}
                        onCancel={() => setShowConfirmation(false)}
                        type="application"
                        isLoading={isApplying}
                    />
                </div>
            )}
        </div>
    );
}

export default function EntityCard({ type, data, layout = 'row' }: EntityCardProps) {
    const navigate = useNavigate();
    const [logoFailed, setLogoFailed] = useState(false);
    // Helper to get common fields safely
    const isCompany = type === 'company';
    const isJob = type === 'job';
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const { showToast } = useToast();

    // Cast data for specific access
    const companyData = isCompany ? (data as any) : null;
    const jobData = isJob ? (data as Job) : null;

    const featured = isCompany ? companyData?.featured : jobData?.featured;
    const logo = isCompany
        ? normalizeLogoUrl(companyData?.logo_url || companyData?.logoUrl)
        : normalizeLogoUrl((jobData as any)?.logo || (jobData as any)?.companyLogoUrl || (jobData as any)?.company_logo_url);
    const name = isCompany ? (companyData?.company_name || companyData?.name) : jobData?.role;

    // Additional fields for Company
    const aboutCompany = companyData?.about_company || companyData?.aboutCompany;
    const jobCount = companyData?.job_count || companyData?.jobCount;
    const jobCategories = companyData?.job_categories || companyData?.jobCategories;
    const companyId = companyData?.id ?? companyData?.company_id;

    // For subtitle: Job uses "Company Name • Design...", Company uses "Industry • Type"

    // Company Card Layout
    if (isCompany && companyData) {
        // Design for Featured Companies (Keep existing)
        if (featured) {
            return (
                <div
                    onClick={() => companyId && navigate(`/companies/${encodeId(companyId)}`)}
                    className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all h-full flex flex-col cursor-pointer group"
                >
                    {/* Header: Logo & Status */}
                    <div className="flex justify-between items-start mb-3">
                        <CompanyLogo logoUrl={logo} companyName={name || 'Company'} size="md" className="border border-gray-100" />
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full uppercase tracking-wider border border-green-100">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                            Actively Hiring
                        </span>
                    </div>

                    {/* Company Info */}
                    <div className="mb-4 flex-1 flex flex-col">
                        <h3 className="text-lg font-bold text-gray-900 mb-0.5 leading-tight w-full truncate" title={name}>{name}</h3>

                        {(companyData.industry || companyData.company_type) && (
                            <p className="text-xs text-gray-500 font-medium mb-3">
                                {[companyData.industry, companyData.company_type]
                                    .filter(val => val && val.toLowerCase() !== 'unknown')
                                    .join(' • ')}
                            </p>
                        )}

                        {companyData.company_size && (
                            <div className="flex flex-wrap gap-2 mt-1 mb-3">
                                <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-gray-600 bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                                    <Users size={10} className="text-blue-500" />
                                    {companyData.company_size.toLocaleString()} Employees
                                </div>
                            </div>
                        )}

                        {aboutCompany && (
                            <p
                                className="text-gray-500 text-xs line-clamp-3 mb-2 flex-1"
                                style={{
                                    fontFamily: '"Plus Jakarta Sans", sans-serif',
                                    fontWeight: 500,
                                    lineHeight: '18px',
                                }}
                            >
                                {aboutCompany.replace(/<[^>]*>?/gm, '')}
                            </p>
                        )}
                    </div>

                    {/* Job Stats - Unified */}
                    {(jobCount > 0 || (jobCategories && jobCategories.length > 0)) && (
                        <div className="border-t border-gray-50 pt-3 mt-1 mb-4">
                            <div className="flex items-center gap-1.5 mb-2">
                                <Briefcase size={14} className="text-gray-400" />
                                <span className="text-xs font-bold text-gray-700">
                                    {jobCount || 0} Open Positions:
                                </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5 max-h-[46px] overflow-hidden">
                                {Array.isArray(jobCategories) && jobCategories.length > 0 ? (
                                    jobCategories.map((cat: any, idx: number) => {
                                        // Ensure we don't accidentally try to render an object
                                        const catName = cat?.name ?? (typeof cat === 'string' ? cat : 'Category');
                                        const catCount = cat?.count ?? 0;
                                        return (
                                            <span key={`cat-${idx}`} className="text-[10px] font-medium text-[#059669] bg-[#F0FDF4] px-1.5 py-0.5 rounded border border-[#059669]/20">
                                                {String(catName)} <span className="text-[#059669]/70">({String(catCount)})</span>
                                            </span>
                                        );
                                    })
                                ) : (
                                    <span className="text-[10px] text-gray-400 italic">Various roles available</span>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Action Button */}
                    <div
                        className="w-full bg-[#059669] text-white py-2.5 rounded-xl text-xs sm:text-sm font-bold group-hover:bg-[#047857] shadow-sm shadow-green-200 transition-all flex items-center justify-center gap-2 mt-auto"
                    >
                        View Details <ArrowRight size={14} />
                    </div>
                </div>
            );
        }

        // Design for Regular Companies (New Design request)
        // Logo, Title, 3 lines of text (Plus Jakarta Sans, 14px, 18px line height), Website Link
        return (
            <div
                onClick={() => companyId && navigate(`/companies/${encodeId(companyId)}`)}
                className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-all h-full flex flex-col items-start text-left cursor-pointer group"
            >
                {/* Logo */}
                <CompanyLogo logoUrl={logo} companyName={name || 'Company'} size="lg" className="border border-gray-100 shadow-sm mb-4" />

                {/* Company Name */}
                <h3 className="text-xl font-bold text-gray-900 mb-1 w-full truncate" title={name}>{name}</h3>

                {/* Industry/Tags row */}
                {(companyData.industry || companyData.company_type) && (
                    <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-2">
                        {[companyData.industry, companyData.company_type]
                            .filter(val => val && val.toLowerCase() !== 'unknown')
                            .join(' • ')}
                    </p>
                )}

                {/* Website Link */}
                {companyData.website && (
                    <a
                        href={companyData.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-[#059669] text-xs font-bold flex items-center gap-1 mb-4 hover:underline"
                    >
                        Website <ArrowRight size={12} className="-rotate-45" />
                    </a>
                )}

                {/* Description */}
                {aboutCompany && (
                    <p
                        className="text-gray-500 mb-6 line-clamp-3 flex-1"
                        style={{
                            fontFamily: '"Plus Jakarta Sans", sans-serif',
                            fontWeight: 500,
                            fontSize: '14px',
                            lineHeight: '18px',
                            letterSpacing: '0px'
                        }}
                    >
                        {aboutCompany.replace(/<[^>]*>?/gm, '')}
                    </p>
                )}

                {/* Job Stats - Unified for Regular */}
                {(jobCount > 0 || (jobCategories && jobCategories.length > 0)) && (
                    <div className="w-full border-t border-gray-50 pt-3 mt-1 mb-4">
                        <div className="flex items-center gap-1.5 mb-2">
                            <Briefcase size={14} className="text-gray-400" />
                            <span className="text-xs font-bold text-gray-700">
                                {jobCount || 0} Open Positions:
                            </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 max-h-[46px] overflow-hidden">
                            {Array.isArray(jobCategories) && jobCategories.length > 0 ? (
                                jobCategories.map((cat: any, idx: number) => {
                                    const catName = cat?.name ?? (typeof cat === 'string' ? cat : 'Category');
                                    const catCount = cat?.count ?? 0;
                                    return (
                                        <span key={`reg-cat-${idx}`} className="text-[10px] font-medium text-[#059669] bg-[#F0FDF4] px-1.5 py-0.5 rounded border border-[#059669]/20">
                                            {String(catName)} <span className="text-[#059669]/70">({String(catCount)})</span>
                                        </span>
                                    );
                                })
                            ) : (
                                <span className="text-[10px] text-gray-400 italic">Various roles available</span>
                            )}
                        </div>
                    </div>
                )}

                {/* View Details Button (Styled like Featured) */}
                <div
                    className="w-full bg-[#059669] text-white py-2.5 rounded-xl text-xs sm:text-sm font-bold group-hover:bg-[#047857] shadow-sm shadow-green-200 transition-all flex items-center justify-center gap-2 mt-auto"
                >
                    View Details <ArrowRight size={14} />
                </div>
            </div>
        );
    }

    // Job Card Layout (Column / Vertical)
    if (isJob && jobData && layout === 'column') {
        return <JobColumnCard jobData={jobData} logo={logo} name={name} />;
    }

    // Job Card Layout (Row / Horizontal - Default)
    return (
        <div className="bg-white rounded-2xl p-5 border border-gray-100 hover:shadow-md transition-all">
            {/* Top Row: Logo + Header */}
            <div className="flex justify-between items-start mb-6">
                <div className="flex gap-4 sm:gap-6">
                    <CompanyLogo logoUrl={logo} companyName={name || 'Company'} size="lg" className="border border-gray-100 shadow-sm" />
                    <div>
                        <h3 className="font-bold text-gray-900 text-xl sm:text-2xl mb-1">{name}</h3>

                        {/* Subtitle Logic */}
                        <p className="text-base text-gray-500 font-medium leading-relaxed">
                            {jobData?.company}
                            <span className="text-gray-300 mx-1.5">•</span>
                            <span className="text-gray-400 font-normal">Design • User Experience • Customer Experience</span>
                        </p>

                        {/* Extra Info under subtitle */}
                        <div className="flex items-center gap-1.5 text-xs text-[#059669] font-bold mt-2">
                            <span className="w-2 h-2 rounded-full bg-[#059669]"></span> 5 SPOT Available
                        </div>
                    </div>
                </div>

                {/* Right Side Badges */}
                <div className="flex flex-col items-end gap-2">
                    <span className="text-xs sm:text-sm text-[#059669] bg-[#ECFDF5] px-3 py-1.5 rounded-lg font-bold whitespace-nowrap">
                        {jobData?.posted}
                    </span>
                </div>
            </div>

            {/* Tags Row */}
            <div className="flex flex-wrap gap-2.5 mb-6 ml-0 sm:ml-[80px]">
                <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded-lg border border-gray-100 font-medium">
                    <MapPin size={14} className="text-gray-400" />
                    {jobData?.location}
                </div>
                <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded-lg border border-gray-100 font-medium">
                    <Briefcase size={14} className="text-gray-400" />
                    {jobData?.type}
                </div>
                <div className="hidden sm:flex items-center gap-2 text-xs sm:text-sm text-blue-600 bg-blue-50 px-3 py-2 rounded-lg border border-blue-100 font-bold">
                    <span className="w-4 h-4 rounded-full border border-blue-400 flex items-center justify-center text-[9px]">✓</span>
                    Top Match
                </div>
            </div>

            {/* Bottom Row / Actions */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between ml-0 sm:ml-[80px] gap-4 sm:gap-6 pt-2">
                <div>
                    <p className="text-[11px] text-gray-400 uppercase tracking-widest font-bold mb-1">TYPICAL SALARY RANGE</p>
                    <p className="text-base sm:text-lg font-bold text-gray-900">{jobData?.salary}</p>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                    <button 
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (agentManaged?.isManagedByAgent) showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error'); }}
                        className={`h-11 w-11 flex items-center justify-center rounded-xl border transition-colors shrink-0 ${agentManaged?.isManagedByAgent ? 'border-gray-200 text-gray-300 cursor-not-allowed bg-gray-50' : 'border-gray-200 text-gray-400 hover:text-[#059669] hover:border-[#059669]'}`}>
                        <Bookmark size={20} />
                    </button>
                    <button 
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (agentManaged?.isManagedByAgent) showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error'); }}
                        className={`h-11 px-6 rounded-xl border text-sm font-bold transition-colors whitespace-nowrap flex-1 sm:flex-none ${agentManaged?.isManagedByAgent ? 'border-gray-200 text-gray-400 cursor-not-allowed bg-gray-50' : 'border-[#059669] text-[#059669] hover:bg-[#ECFDF5]'}`}>
                        {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Cover Letter'}
                    </button>
                    <button 
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (agentManaged?.isManagedByAgent) showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error'); }}
                        className={`h-11 px-8 rounded-xl text-sm font-bold shadow-sm transition-all flex items-center justify-center gap-2 whitespace-nowrap flex-1 sm:flex-none ${agentManaged?.isManagedByAgent ? 'bg-gray-400 text-white cursor-not-allowed opacity-70' : 'bg-[#059669] text-white hover:bg-[#047857] shadow-green-200'}`}>
                        {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Apply Now!'} {!agentManaged?.isManagedByAgent && <ArrowRight size={16} />}
                    </button>
                </div>
            </div>
        </div>
    );
}
