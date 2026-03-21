import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useOnboarding } from '../../context/OnboardingContext';
import { API_BASE_URL } from '../../config/api';
import ProgressBar from '../../components/onboarding/ProgressBar';
import OnboardingHeader from '../../components/onboarding/OnboardingHeader';
import ChipInput from '../../components/ChipInput';
import logo from '../../assets/blacklogo1.png';

interface RoleEntry {
    id: number | null;
    name: string;
}

interface CompanyEntry {
    id: number | null;
    name: string;
}

const normalizeName = (value: string) => value.trim().toLowerCase();

const OnboardingFour = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const { onboardingData, updateOnboardingData, isOnboardingCompleted, loading: contextLoading } = useOnboarding();

    useEffect(() => {
        if (isOnboardingCompleted) {
            navigate('/dashboard', { replace: true });
        }
    }, [isOnboardingCompleted, navigate]);

    if (contextLoading) {
        return (
            <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-[#F3F1E4]">
                <div className="w-16 h-16 border-4 border-[#008459] border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-gray-600 font-medium font-jakarta text-lg sm:text-xl">Loading your profile...</p>
            </div>
        );
    }

    const [roles, setRoles] = useState<RoleEntry[]>([]);
    const [companies, setCompanies] = useState<CompanyEntry[]>([]);
    const [roleSuggestions, setRoleSuggestions] = useState<string[]>([]);
    const [companySuggestions, setCompanySuggestions] = useState<string[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [apiError, setApiError] = useState('');

    // Maps to track search-returned IDs alongside display name strings
    const roleIdMap = useRef<Map<string, number | null>>(new Map());
    const companyIdMap = useRef<Map<string, number | null>>(new Map());

    const roleDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const companyDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const fetchRoleSuggestions = useCallback(async (query: string) => {
        if (query.length < 2) {
            setRoleSuggestions([]);
            return;
        }
        try {
            const token = await getToken();
            const res = await axios.get(
                `${API_BASE_URL}/api/companies/job-roles/search?q=${encodeURIComponent(query)}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const results: Array<{ id: number; name: string }> = res.data.data ?? [];
            const uniqueNames = new Map<string, string>();

            // Store normalized name -> id and dedupe suggestion labels.
            results.forEach((r) => {
                const key = normalizeName(r.name);
                if (!roleIdMap.current.has(key)) {
                    roleIdMap.current.set(key, r.id);
                }
                if (!uniqueNames.has(key)) {
                    uniqueNames.set(key, r.name);
                }
            });

            setRoleSuggestions(Array.from(uniqueNames.values()));
        } catch {
            setRoleSuggestions([]);
        }
    }, [getToken]);

    const fetchCompanySuggestions = useCallback(async (query: string) => {
        if (query.length < 2) {
            setCompanySuggestions([]);
            return;
        }
        try {
            const token = await getToken();
            const res = await axios.get(
                `${API_BASE_URL}/api/companies/suggest/names?q=${encodeURIComponent(query)}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const results: Array<{ id: number; company_name: string }> = res.data.data ?? [];
            const uniqueNames = new Map<string, string>();

            results.forEach((c) => {
                const key = normalizeName(c.company_name);
                if (!companyIdMap.current.has(key)) {
                    companyIdMap.current.set(key, c.id);
                }
                if (!uniqueNames.has(key)) {
                    uniqueNames.set(key, c.company_name);
                }
            });

            setCompanySuggestions(Array.from(uniqueNames.values()));
        } catch {
            setCompanySuggestions([]);
        }
    }, [getToken]);

    const handleRoleQueryChange = useCallback((query: string) => {
        if (roleDebounceRef.current) clearTimeout(roleDebounceRef.current);
        roleDebounceRef.current = setTimeout(() => fetchRoleSuggestions(query), 300);
    }, [fetchRoleSuggestions]);

    const handleCompanyQueryChange = useCallback((query: string) => {
        if (companyDebounceRef.current) clearTimeout(companyDebounceRef.current);
        companyDebounceRef.current = setTimeout(() => fetchCompanySuggestions(query), 300);
    }, [fetchCompanySuggestions]);

    const handleCompleteSetup = async () => {
        if (roles.length === 0) {
            setApiError('Please enter at least one target role.');
            return;
        }
        setIsSubmitting(true);
        setApiError('');
        try {
            const token = await getToken();
            await axios.post(
                `${API_BASE_URL}/api/auth/onboarding/preferences`,
                {
                    roles,
                    companies,
                    jobIntent: onboardingData.jobIntent,
                    isActivelyLooking: onboardingData.jobIntent === 'actively_applying',
                    isExploringOpportunities: onboardingData.jobIntent === 'exploring',
                    notLookingRightNow: onboardingData.jobIntent === 'not_looking',
                    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            updateOnboardingData('preferences', { roles, companies });
            navigate('/onboarding/success');
        } catch {
            setApiError('Failed to save your preferences. Please try again.');
            setIsSubmitting(false);
        }
    };

    return (
        <div
            className="min-h-screen w-screen flex flex-col items-center justify-center p-4 sm:p-6 md:p-8 lg:p-10 2xl:p-12"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            <div className="w-full max-w-4xl 2xl:max-w-5xl flex flex-col gap-6 sm:gap-8 md:gap-10">

                {/* Header Section */}
                <div className="flex-shrink-0 flex flex-col gap-4">
                    <div className="flex items-start justify-between">
                        <ProgressBar currentStep={4} totalSteps={4} />
                        <img src={logo} alt="CareerPanda" className="h-16 sm:h-20 md:h-24 lg:h-32 2xl:h-36 object-contain" />
                    </div>
                    <OnboardingHeader
                        icon="https://res.cloudinary.com/dinjlr7se/image/upload/v1769835924/buldonbording3_a6aqvc.png"
                        title="Clarity in your path brings"
                        highlight="opportunities closer!"
                        subtitle="Find your best job matches instantly."
                    />
                    <h3 className="text-sm sm:text-base md:text-lg lg:text-2xl 2xl:text-4xl font-semibold text-center text-gray-900 leading-tight mt-4">
                        Define Your Job Preferences & Career Targets 🎯
                    </h3>
                </div>

                {/* Main Content: ChipInput Fields */}
                <div className="w-full flex flex-col items-center gap-6 2xl:gap-10">
                    <div className="w-full">
                        <ChipInput
                            label="What roles are you Targeting?"
                            chips={roles.map((r) => r.name)}
                            onAdd={(role) => {
                                setRoles((prev) =>
                                    prev.some((r) => normalizeName(r.name) === normalizeName(role))
                                        ? prev
                                        : [...prev, { id: roleIdMap.current.get(normalizeName(role)) ?? null, name: role }]
                                );
                            }}
                            onRemove={(role) => setRoles((prev) => prev.filter((r) => r.name !== role))}
                            suggestions={roleSuggestions}
                            onQueryChange={handleRoleQueryChange}
                            placeholder="Eg: Web Developer, AI/ML Engineer"
                        />
                    </div>

                    <div className="w-full">
                        <ChipInput
                            label="Do you have specific companies in mind?"
                            chips={companies.map((c) => c.name)}
                            onAdd={(company) => {
                                setCompanies((prev) =>
                                    prev.some((c) => normalizeName(c.name) === normalizeName(company))
                                        ? prev
                                        : [...prev, { id: companyIdMap.current.get(normalizeName(company)) ?? null, name: company }]
                                );
                            }}
                            onRemove={(company) => setCompanies((prev) => prev.filter((c) => c.name !== company))}
                            suggestions={companySuggestions}
                            onQueryChange={handleCompanyQueryChange}
                            placeholder="Eg: Google, Facebook, Amazon"
                        />
                    </div>
                </div>

                {/* Inline API error */}
                {apiError && (
                    <p className="text-sm text-red-600 text-center" role="alert">
                        {apiError}
                    </p>
                )}

                {/* Footer */}
                <div className="flex-shrink-0 flex items-center justify-center gap-6 mt-4">
                    <button
                        onClick={() => navigate('/onboarding/step-3')}
                        className="px-8 sm:px-10 py-2.5 sm:py-3 border-2 border-gray-300 hover:border-gray-400 text-gray-700 font-medium rounded-lg text-sm sm:text-base"
                    >
                        Back
                    </button>
                    <button
                        onClick={handleCompleteSetup}
                        disabled={isSubmitting}
                        className="px-10 sm:px-12 py-2.5 sm:py-3 bg-gray-900 hover:bg-gray-800 text-white font-medium rounded-lg shadow-lg text-sm sm:text-base"
                    >
                        {isSubmitting ? 'Completing...' : 'Complete Setup'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default OnboardingFour;
