import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useOnboarding } from '../../context/OnboardingContext';
import { API_BASE_URL } from '../../config/api';
import ProgressBar from '../../components/onboarding/ProgressBar';
import OnboardingHeader from '../../components/onboarding/OnboardingHeader';
import FullAddressInput from '../../components/job-seeker/common/FullAddressInput';
import ChipInput from '../../components/ChipInput';
import axios from 'axios';
import logo from '../../assets/blacklogo1.png';

// Task 5.4: Pure helper — exported for property-based testing
export function validateDateRange(startDate: string, expiryDate: string): string | null {
    if (startDate && expiryDate && expiryDate < startDate) {
        return 'Expiry date must be after start date';
    }
    return null;
}

export function validateVisaDates(startDate: string, expiryDate: string): string | null {
    if (startDate && !expiryDate) {
        return 'Please select visa expiry date.';
    }

    if (!startDate && expiryDate) {
        return 'Please select visa start date.';
    }

    return validateDateRange(startDate, expiryDate);
}

const VISA_OPTIONS = ['F-1', 'OPT', 'H-1B', 'Green Card', 'Citizen', 'TN', 'L-1', 'Other'];
const OTHER_VISA_OPTION = 'Other';

type WorkAuthorizationType = {
    id: number;
    code?: string;
    name: string;
    country?: string;
};

// Task 5.1: OnboardingTwo with all required local state
const OnboardingTwo = () => {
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

    const [location, setLocation] = useState('');
    const [locationObj, setLocationObj] = useState<{
        formatted: string;
        city?: string;
        state?: string;
        country?: string;
    } | null>(null);
    const [visaStatuses, setVisaStatuses] = useState<string[]>([]);
    const [startDate, setStartDate] = useState('');
    const [expiryDate, setExpiryDate] = useState('');
    const [requiresH1b, setRequiresH1b] = useState(false);
    const [workAuthTypes, setWorkAuthTypes] = useState<WorkAuthorizationType[]>([]);
    const [dateError, setDateError] = useState('');
    const [locationError, setLocationError] = useState('');
    const [visaError, setVisaError] = useState('');
    const [customVisaStatus, setCustomVisaStatus] = useState('');
    const [isAddingCustomVisa, setIsAddingCustomVisa] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [apiError, setApiError] = useState('');

    const normalizedVisaOptions = (() => {
        const sourceOptions = workAuthTypes.length > 0 ? workAuthTypes.map((type) => type.name) : VISA_OPTIONS;
        const seen = new Set<string>();
        const withoutOther: string[] = [];

        sourceOptions.forEach((option) => {
            const trimmed = String(option || '').trim();
            if (!trimmed) return;
            const normalized = trimmed.toLowerCase();
            if (seen.has(normalized) || normalized === OTHER_VISA_OPTION.toLowerCase()) return;
            seen.add(normalized);
            withoutOther.push(trimmed);
        });

        return [...withoutOther, OTHER_VISA_OPTION];
    })();

    const addCustomVisaChip = () => {
        const trimmed = customVisaStatus.trim();
        if (!trimmed) {
            setVisaError('Please enter your custom visa status.');
            return;
        }

        if (!visaStatuses.includes(trimmed)) {
            setVisaStatuses((prev) => [...prev, trimmed]);
        }

        setCustomVisaStatus('');
        setIsAddingCustomVisa(false);
        setVisaError('');
    };

    const handleCustomVisaKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addCustomVisaChip();
        }
    };

    useEffect(() => {
        const loadWorkAuthTypes = async () => {
            try {
                const token = await getToken();
                if (!token) return;

                const response = await axios.get(`${API_BASE_URL}/api/profile/work-authorizations/types`, {
                    headers: { Authorization: `Bearer ${token}` },
                });

                const rows = Array.isArray(response.data) ? response.data : [];
                setWorkAuthTypes(rows);
            } catch {
                setWorkAuthTypes([]);
            }
        };

        loadWorkAuthTypes();
    }, [getToken]);

    // Task 3.7: handleNext — validate, call backend, update context, navigate
    const handleNext = async () => {
        const trimmedLocation = location.trim();

        setApiError('');
        setLocationError('');
        setVisaError('');
        setDateError('');

        if (!trimmedLocation) {
            setLocationError('Current location is required to continue.');
            return;
        }

        if (visaStatuses.length === 0) {
            setVisaError('Please add at least one visa/work authorization status.');
            return;
        }

        const pendingCustomVisaStatus = customVisaStatus.trim();
        if (isAddingCustomVisa && !pendingCustomVisaStatus) {
            setVisaError('Please enter your custom visa status.');
            return;
        }

        const visaStatusesForSave = Array.from(new Set([
            ...visaStatuses.map((status) => String(status || '').trim()).filter(Boolean),
            ...(isAddingCustomVisa && pendingCustomVisaStatus ? [pendingCustomVisaStatus] : []),
        ]));

        const error = validateVisaDates(startDate, expiryDate);
        if (error) {
            setDateError(error);
            return;
        }

        const payloadLocation = locationObj ?? { formatted: trimmedLocation };

        setIsSubmitting(true);
        try {
            const token = await getToken();
            const otherTypeId = workAuthTypes.find(
                (type) => type.name?.trim().toLowerCase() === OTHER_VISA_OPTION.toLowerCase()
            )?.id;

            const selectedVisaTypeIds = visaStatusesForSave
                .map((selectedName) => {
                    const normalizedSelected = selectedName.trim().toLowerCase();
                    const matchedType = workAuthTypes.find(
                        (type) => type.name?.trim().toLowerCase() === normalizedSelected
                    )?.id;

                    return matchedType ?? otherTypeId;
                })
                .filter((id): id is number => typeof id === 'number');

            await axios.post(
                `${API_BASE_URL}/api/auth/onboarding/work-auth`,
                {
                    jobIntent: onboardingData.jobIntent,
                    isActivelyLooking: onboardingData.jobIntent === 'actively_applying',
                    isExploringOpportunities: onboardingData.jobIntent === 'exploring',
                    notLookingRightNow: onboardingData.jobIntent === 'not_looking',
                    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                    location: payloadLocation,
                    visaStatuses: visaStatusesForSave,
                    visaTypeIds: selectedVisaTypeIds,
                    startDate,
                    expiryDate,
                    requiresH1bSponsorship: requiresH1b,
                },
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );
            updateOnboardingData('location', payloadLocation);
            updateOnboardingData('visa', {
                statuses: visaStatusesForSave,
                startDate,
                expiryDate,
                requiresH1bSponsorship: requiresH1b,
            });
            navigate('/onboarding/step-3');
        } catch (error) {
            if (axios.isAxiosError(error)) {
                const responseMessage = error.response?.data?.message;
                if (typeof responseMessage === 'string' && responseMessage.trim()) {
                    setApiError(responseMessage);
                } else if (Array.isArray(responseMessage) && responseMessage.length > 0) {
                    setApiError(String(responseMessage[0]));
                } else {
                    setApiError('Failed to save your work authorization. Please try again.');
                }
            } else {
                setApiError('Failed to save your work authorization. Please try again.');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    // Task 5.7: Skip — navigate without saving
    const handleSkip = () => {
        navigate('/onboarding/step-3');
    };

    return (
        <div
            className="min-h-screen w-screen flex flex-col items-center justify-center p-4 sm:p-6 md:p-8 lg:p-10 2xl:p-12"
            style={{
                background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)',
            }}
        >
            {/* Main Container */}
            <div className="w-full max-w-2xl lg:max-w-3xl 2xl:max-w-4xl flex flex-col gap-4 sm:gap-6 md:gap-8 lg:gap-10 2xl:gap-12">
                {/* Header Section */}
                <div className="flex-shrink-0 flex flex-col gap-3 sm:gap-4 md:gap-5 lg:gap-6">
                    {/* Top Bar — Task 5.1: ProgressBar currentStep=2 totalSteps=4 */}
                    <div className="flex items-center justify-between gap-4">
                        <ProgressBar currentStep={2} totalSteps={4} />
                        <img
                            src={logo}
                            alt="CareerPanda"
                            className="h-20 sm:h-24 md:h-28 lg:h-32 2xl:h-36 object-contain"
                        />
                    </div>

                    {/* Header Content */}
                    <OnboardingHeader
                        icon="https://res.cloudinary.com/dinjlr7se/image/upload/v1769835923/onbording1bag_gfs6gs.png"
                        title="Tell us where you are,"
                        highlight="and where you're headed"
                        subtitle="Share your location and work authorization so we can surface the right opportunities."
                    />
                </div>

                {/* Form Section */}
                <div className="flex-shrink-0 flex flex-col gap-5 sm:gap-6 bg-white rounded-2xl p-5 sm:p-6 md:p-8 shadow-sm">
                    {/* Task 5.2: Location input via Geoapify */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Where are you currently located
                        </label>
                        <FullAddressInput
                            value={location}
                            onChange={(val, placeObj) => {
                                setLocation(val);
                                setLocationError('');
                                if (placeObj) {
                                    setLocationObj({
                                        formatted: placeObj.formatted ?? val,
                                        city: placeObj.city,
                                        state: placeObj.state,
                                        country: placeObj.country,
                                    });
                                } else {
                                    // User typed manually — clear structured data until they pick a suggestion
                                    setLocationObj(null);
                                }
                            }}
                            placeholder="Eg: Austin, TX, United States"
                        />
                        {locationError && (
                            <p className="mt-1 text-sm text-red-600" role="alert">
                                {locationError}
                            </p>
                        )}
                    </div>

                    {/* Task 5.3: Visa status chip input */}
                    <ChipInput
                        label="What is your current visa status"
                        chips={visaStatuses}
                        onAdd={(val) => {
                            setVisaError('');
                            const normalized = val.trim().toLowerCase();
                            if (normalized === OTHER_VISA_OPTION.toLowerCase()) {
                                setIsAddingCustomVisa(true);
                                setCustomVisaStatus('');
                                return;
                            }

                            if (!visaStatuses.includes(val)) {
                                setVisaStatuses((prev) => [...prev, val]);
                            }
                        }}
                        onRemove={(val) => {
                            setVisaError('');
                            setVisaStatuses((prev) => prev.filter((s) => s !== val));
                        }}
                        predefinedOptions={normalizedVisaOptions}
                        keepDropdownOpenOnSelect={(option) => option.trim().toLowerCase() === OTHER_VISA_OPTION.toLowerCase()}
                        dropdownContent={isAddingCustomVisa ? (
                            <div className="space-y-2">
                                <p className="text-xs font-medium text-gray-700">Please specify your visa status</p>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={customVisaStatus}
                                        autoFocus
                                        onChange={(e) => {
                                            setCustomVisaStatus(e.target.value);
                                            setVisaError('');
                                        }}
                                        onKeyDown={handleCustomVisaKeyDown}
                                        placeholder="Type your visa status"
                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                                    />
                                    <button
                                        type="button"
                                        onClick={addCustomVisaChip}
                                        className="px-4 py-2 text-sm font-medium rounded-lg bg-panda-green text-white hover:bg-[#047857] transition-colors"
                                    >
                                        Add
                                    </button>
                                </div>
                            </div>
                        ) : null}
                        placeholder="Select or type a visa status"
                    />
                    {visaError && (
                        <p className="text-sm text-red-600" role="alert">
                            {visaError}
                        </p>
                    )}

                    {/* Task 5.4: Date fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label
                                htmlFor="visa-start-date"
                                className="block text-sm font-medium text-gray-700 mb-1"
                            >
                                Visa Start Date
                            </label>
                            <input
                                id="visa-start-date"
                                type="date"
                                value={startDate}
                                onChange={(e) => {
                                    setStartDate(e.target.value);
                                    setDateError('');
                                }}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="visa-expiry-date"
                                className="block text-sm font-medium text-gray-700 mb-1"
                            >
                                Visa Expiry Date
                            </label>
                            <input
                                id="visa-expiry-date"
                                type="date"
                                value={expiryDate}
                                min={startDate || undefined}
                                onChange={(e) => {
                                    setExpiryDate(e.target.value);
                                    setDateError('');
                                }}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                            />
                        </div>
                    </div>

                    {/* Date validation error */}
                    {dateError && (
                        <p className="text-sm text-red-600" role="alert">
                            {dateError}
                        </p>
                    )}

                    {/* Task 5.5: H1B sponsorship toggle */}
                    <div className="flex items-center justify-between gap-4">
                        <label
                            htmlFor="h1b-toggle"
                            className="text-sm font-medium text-gray-700 cursor-pointer"
                        >
                            Do you require H1B visa sponsorship now or in future?
                        </label>
                        <button
                            id="h1b-toggle"
                            type="button"
                            role="switch"
                            aria-checked={requiresH1b}
                            onClick={() => setRequiresH1b((prev) => !prev)}
                            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 ${requiresH1b ? 'bg-teal-600' : 'bg-gray-200'
                                }`}
                        >
                            <span
                                aria-hidden="true"
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${requiresH1b ? 'translate-x-5' : 'translate-x-0'
                                    }`}
                            />
                        </button>
                    </div>
                </div>

                {/* Footer — Task 5.6 Next, Task 5.7 Skip */}
                <div className="flex-shrink-0 flex items-center justify-center gap-4 sm:gap-6 md:gap-8 lg:gap-10">
                    <button
                        onClick={handleSkip}
                        className="text-xs sm:text-sm md:text-base lg:text-lg 2xl:text-xl text-gray-600 hover:text-gray-800 underline transition-colors"
                    >
                        Skip
                    </button>

                    <button
                        onClick={handleNext}
                        disabled={isSubmitting}
                        className="px-6 sm:px-8 md:px-10 lg:px-12 2xl:px-16 py-2 sm:py-2.5 md:py-3 lg:py-3.5 2xl:py-4 bg-gray-900 hover:bg-gray-800 text-white font-medium rounded-lg shadow-lg text-sm sm:text-base md:text-lg lg:text-xl 2xl:text-2xl transition-colors disabled:opacity-50"
                    >
                        {isSubmitting ? 'Saving...' : 'Next'}
                    </button>
                </div>

                {/* Task 3.7: Inline API error */}
                {apiError && (
                    <p className="text-sm text-red-600 text-center" role="alert">
                        {apiError}
                    </p>
                )}
            </div>
        </div>
    );
};

export default OnboardingTwo;
