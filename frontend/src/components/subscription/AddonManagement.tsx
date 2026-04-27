import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';

interface Addon {
    id: number;
    planName: string;
    startDate: string;
    endDate: string;
    price: string;
    expiringSoon: boolean;
    limits: {
        resumes?: number;
        coverLetters?: number;
        atsChecks?: number;
        jobApplies?: number;
        jobTailor?: number;
        jobMatch?: number;
        resumesBuild?: number;
    };
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function AddonManagement() {
    const { getToken, isSignedIn } = useAuth();
    const [addons, setAddons] = useState<Addon[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchAddons = async () => {
            if (!isSignedIn) return;

            try {
                const token = await getToken();
                const res = await fetch(`${API_URL}/api/subscriptions/usage`, {
                    headers: { Authorization: `Bearer ${token}` },
                });

                if (res.ok) {
                    const data = await res.json();
                    // TASK 22.1: Show list of active add-ons with expiration dates
                    const activeAddons = (data.subscriptions?.filter((sub: any) => sub.isAddon) || []).map((sub: any) => ({
                        id: sub.id,
                        planName: sub.planName,
                        startDate: sub.startDate,
                        endDate: sub.endDate,
                        price: sub.price,
                        expiringSoon: sub.expiringSoon,
                        // Get limits from the subscription plan - these are the max limits the add-on provides
                        limits: {
                            resumes: 0, // Will be populated from plan details if needed
                            coverLetters: 0,
                            atsChecks: 0,
                            jobApplies: 0,
                            jobTailor: 0,
                            jobMatch: 0,
                            resumesBuild: 0,
                        }
                    }));
                    
                    // Fetch individual plan details to get actual limits
                    const addonsWithLimits = await Promise.all(
                        activeAddons.map(async (addon) => {
                            try {
                                const planRes = await fetch(`${API_URL}/api/subscriptions/plans`, {
                                    headers: { Authorization: `Bearer ${token}` },
                                });
                                if (planRes.ok) {
                                    const plansData = await planRes.json();
                                    const matchingPlan = plansData.find((p: any) => p.name === addon.planName);
                                    if (matchingPlan) {
                                        return {
                                            ...addon,
                                            limits: {
                                                resumes: matchingPlan.max_resumes_download || 0,
                                                coverLetters: matchingPlan.max_cover_letters_download || 0,
                                                atsChecks: matchingPlan.max_ats_checks || 0,
                                                jobApplies: matchingPlan.max_jobs_apply || 0,
                                                jobTailor: matchingPlan.max_jobs_tailor || 0,
                                                jobMatch: matchingPlan.max_job_match || 0,
                                                resumesBuild: matchingPlan.max_resumes_build || 0,
                                            }
                                        };
                                    }
                                }
                            } catch (err) {
                                console.error('Failed to fetch plan details:', err);
                            }
                            return addon;
                        })
                    );
                    
                    setAddons(addonsWithLimits);
                }
            } catch (error) {
                console.error('Failed to fetch add-ons:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchAddons();
    }, [isSignedIn, getToken]);

    if (loading) {
        return (
            <div className="bg-white rounded-xl shadow-sm p-6 flex justify-center items-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#F97316] border-t-transparent"></div>
            </div>
        );
    }

    if (addons.length === 0) {
        return (
            <div className="bg-white rounded-xl shadow-sm p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-3">Add-ons</h3>
                <div className="text-center py-8">
                    <p className="text-gray-600 mb-4">You don't have any active add-ons</p>
                    {/* TASK 22.3: Show "Purchase More" link to add-ons page */}
                    <button
                        onClick={() => window.location.href = '/pricing'}
                        className="px-6 py-2 bg-orange-500 text-white rounded-lg font-semibold hover:bg-orange-600 transition-colors"
                    >
                        Browse Add-ons
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-900">Active Add-ons</h3>
                {/* TASK 22.3: Show "Purchase More" link */}
                <button
                    onClick={() => window.location.href = '/pricing'}
                    className="text-sm text-orange-600 hover:text-orange-700 font-semibold"
                >
                    + Purchase More
                </button>
            </div>

            <div className="space-y-4">
                {addons.map((addon) => (
                    <div
                        key={addon.id}
                        className="border border-orange-200 rounded-lg p-4 bg-orange-50 hover:shadow-md transition-shadow"
                    >
                        <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                                <h4 className="font-bold text-gray-900">{addon.planName}</h4>
                                {/* TASK 22.1: Show expiration dates */}
                                <p className="text-sm text-gray-600 mt-1">
                                    Expires: {new Date(addon.endDate).toLocaleDateString()}
                                </p>
                                {addon.expiringSoon && (
                                    <p className="text-xs text-orange-600 font-semibold mt-1">
                                        ⚠️ Expiring within 7 days
                                    </p>
                                )}
                            </div>
                            <div className="text-right">
                                <p className="font-bold text-gray-900 text-lg">${addon.price}</p>
                                {/* TASK 22.2: Add "Renew Add-on" button for expiring add-ons */}
                                {addon.expiringSoon && (
                                    <button
                                        onClick={() => window.location.href = '/pricing'}
                                        className="mt-2 px-4 py-1 bg-orange-500 text-white rounded text-sm font-semibold hover:bg-orange-600 transition-colors"
                                    >
                                        Renew
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* TASK 22.4: Display individual add-on limits */}
                        <div className="border-t border-orange-200 pt-3 mt-3">
                            <p className="text-xs font-semibold text-gray-700 mb-2">Included Limits:</p>
                            <div className="grid grid-cols-2 gap-2">
                                {addon.limits?.resumes && addon.limits.resumes > 0 ? (
                                    <LimitBadge label="Resumes" value={addon.limits.resumes} />
                                ) : null}
                                {addon.limits?.coverLetters && addon.limits.coverLetters > 0 ? (
                                    <LimitBadge label="Cover Letters" value={addon.limits.coverLetters} />
                                ) : null}
                                {addon.limits?.atsChecks && addon.limits.atsChecks > 0 ? (
                                    <LimitBadge label="ATS Checks" value={addon.limits.atsChecks} />
                                ) : null}
                                {addon.limits?.jobApplies && addon.limits.jobApplies > 0 ? (
                                    <LimitBadge label="Job Applications" value={addon.limits.jobApplies} />
                                ) : null}
                                {addon.limits?.jobTailor && addon.limits.jobTailor > 0 ? (
                                    <LimitBadge label="Job Tailored" value={addon.limits.jobTailor} />
                                ) : null}
                                {addon.limits?.jobMatch && addon.limits.jobMatch > 0 ? (
                                    <LimitBadge label="Job Matches" value={addon.limits.jobMatch} />
                                ) : null}
                                {addon.limits?.resumesBuild && addon.limits.resumesBuild > 0 ? (
                                    <LimitBadge label="Resume Builds" value={addon.limits.resumesBuild} />
                                ) : null}
                                {(!addon.limits || Object.values(addon.limits).every(v => !v || v === 0)) && (
                                    <p className="col-span-2 text-xs text-gray-500 italic">
                                        Add-on limits are included in your total usage
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* TASK 22.5: Add tooltips explaining how add-ons work */}
                        <div className="mt-3 bg-white rounded p-2 border border-orange-100">
                            <p className="text-xs text-gray-600">
                                💡 <span className="font-semibold">How it works:</span> Add-on limits stack with your main plan. 
                                When you use a feature, limits are consumed from the subscription expiring soonest.
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function LimitBadge({ label, value }: { label: string; value: number }) {
    return (
        <div className="flex items-center gap-1 text-xs bg-white rounded px-2 py-1 border border-orange-200">
            <svg className="w-3 h-3 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="text-gray-700">
                <span className="font-bold text-orange-600">+{value}</span> {label}
            </span>
        </div>
    );
}
