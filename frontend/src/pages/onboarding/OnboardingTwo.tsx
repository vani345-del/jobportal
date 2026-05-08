import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useOnboarding } from '../../context/OnboardingContext';
import { API_BASE_URL } from '../../config/api';
import ProgressBar from '../../components/onboarding/ProgressBar';
import OnboardingHeader from '../../components/onboarding/OnboardingHeader';
import FullAddressInput from '../../components/job-seeker/common/FullAddressInput';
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
    // Only validate the relationship between the two dates when both are provided
    if (startDate && expiryDate) {
        const start = new Date(startDate);
        const expiry = new Date(expiryDate);
        start.setHours(0, 0, 0, 0);
        expiry.setHours(0, 0, 0, 0);

        if (expiry <= start) {
            return 'Expiry date must be after the start date';
        }
    }

    return null;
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

    // All useState MUST be declared before any early return (Rules of Hooks)
    const [location, setLocation] = useState('');
    const [locationObj, setLocationObj] = useState<{
        formatted: string;
        city?: string;
        state?: string;
        country?: string;
    } | null>(null);
    const [selectedVisaTypeId, setSelectedVisaTypeId] = useState<number | null>(null);
    const [customVisaName, setCustomVisaName] = useState('');
    const [startDate, setStartDate] = useState('');
    const [expiryDate, setExpiryDate] = useState('');
    const [requiresH1b, setRequiresH1b] = useState(false);
    const [workAuthTypes, setWorkAuthTypes] = useState<WorkAuthorizationType[]>([]);
    const [isLoadingAuthTypes, setIsLoadingAuthTypes] = useState(false);
    const [dateError, setDateError] = useState('');
    const [locationError, setLocationError] = useState('');
    const [visaError, setVisaError] = useState('');
    const [customNameError, setCustomNameError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [apiError, setApiError] = useState('');

    // Check if "Other" is selected
    // NOTE: bigint IDs from PostgreSQL arrive as strings from the API; use Number() for comparison
    const selectedType = workAuthTypes.find(t => Number(t.id) === selectedVisaTypeId);
    const isOtherSelected = !!(selectedType && selectedType.name && selectedType.name.toLowerCase().includes('other'));

    useEffect(() => {
        if (isOnboardingCompleted) {
            navigate('/dashboard', { replace: true });
        }
    }, [isOnboardingCompleted, navigate]);

    useEffect(() => {
        const loadWorkAuthTypes = async () => {
            try {
                setIsLoadingAuthTypes(true);
                const token = await getToken();
                if (!token) return;

                const response = await axios.get(`${API_BASE_URL}/api/profile/work-authorizations/types`, {
                    headers: { Authorization: `Bearer ${token}` },
                });

                const rows = Array.isArray(response.data) ? response.data : [];
                setWorkAuthTypes(rows);
            } catch {
                setWorkAuthTypes([]);
            } finally {
                setIsLoadingAuthTypes(false);
            }
        };

        loadWorkAuthTypes();
    }, [getToken]);

    if (contextLoading) {
        return (
            <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-[#F3F1E4]">
                <div className="w-16 h-16 border-4 border-[#008459] border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-gray-600 font-medium font-jakarta text-lg sm:text-xl">Loading your profile...</p>
            </div>
        );
    }

    // Task 3.7: handleNext — validate, call backend, update context, navigate
    const handleNext = async () => {
        const trimmedLocation = location.trim();

        setApiError('');
        setLocationError('');
        setVisaError('');
        setCustomNameError('');
        setDateError('');

        if (!trimmedLocation) {
            setLocationError('Current location is required to continue.');
            return;
        }

        if (!selectedVisaTypeId) {
            setVisaError('Please select your visa/work authorization status.');
            return;
        }

        // Validate custom visa name if "Other" is selected
        if (isOtherSelected && !customVisaName.trim()) {
            setCustomNameError('Please enter your visa or work authorization type.');
            return;
        }

        const error = validateVisaDates(startDate, expiryDate);
        if (error) {
            setDateError(error);
            return;
        }

        const payloadLocation = locationObj ?? { formatted: trimmedLocation };

        setIsSubmitting(true);
        try {
            const token = await getToken();

            // Get the selected visa type name
            const selectedTypeName = selectedType?.name || '';
            const visaStatusForSave = isOtherSelected && customVisaName.trim()
                ? customVisaName.trim()
                : selectedTypeName;

            await axios.post(
                `${API_BASE_URL}/api/auth/onboarding/work-auth`,
                {
                    jobIntent: onboardingData.jobIntent,
                    isActivelyLooking: onboardingData.jobIntent === 'actively_applying',
                    isExploringOpportunities: onboardingData.jobIntent === 'exploring',
                    notLookingRightNow: onboardingData.jobIntent === 'not_looking',
                    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                    location: payloadLocation,
                    visaStatuses: [visaStatusForSave],
                    visaTypeIds: [selectedVisaTypeId],
                    customTypeName: isOtherSelected ? customVisaName.trim() : undefined,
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
                statuses: [visaStatusForSave],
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

                    {/* Visa Status Dropdown */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            What is your current visa status? *
                        </label>
                        {isLoadingAuthTypes ? (
                            <div className="w-full border border-gray-300 rounded-lg py-6 px-3 flex items-center justify-center bg-white">
                                <div className="flex items-center gap-2 text-sm text-gray-600">
                                    <span className="w-4 h-4 border-2 border-gray-300 border-t-teal-600 rounded-full animate-spin shrink-0" />
                                    <span>Loading visa types...</span>
                                </div>
                            </div>
                        ) : workAuthTypes.length > 0 ? (
                            <div className="border border-gray-300 rounded-lg p-4 bg-white max-h-60 overflow-y-auto space-y-2">
                                {workAuthTypes.map((authType) => {
                                    const authTypeId = Number(authType.id);
                                    const checked = selectedVisaTypeId === authTypeId;

                                    return (
                                        <label key={authTypeId} className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer hover:bg-gray-50 p-2 rounded-lg transition-colors">
                                            <input
                                                type="radio"
                                                name="visa_type"
                                                checked={checked}
                                                onChange={() => {
                                                    setSelectedVisaTypeId(authTypeId);
                                                    setVisaError('');
                                                    // Clear custom name if switching away from "Other"
                                                    if (!authType.name?.toLowerCase().includes('other')) {
                                                        setCustomVisaName('');
                                                    }
                                                }}
                                                className="w-4 h-4 text-teal-600 border-gray-300 focus:ring-teal-500"
                                            />
                                            <span>{authType.name}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="w-full border border-gray-300 rounded-lg py-3 px-3 text-sm text-amber-700 bg-amber-50">
                                Visa types are unavailable. Please refresh the page and try again.
                            </div>
                        )}
                        {visaError && (
                            <p className="mt-1 text-sm text-red-600" role="alert">
                                {visaError}
                            </p>
                        )}
                    </div>

                    {/* Custom Visa Name - Show only when "Other" is selected */}
                    {isOtherSelected && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Please specify your work authorization type <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={customVisaName}
                                onChange={(e) => {
                                    setCustomVisaName(e.target.value);
                                    if (e.target.value.trim()) setCustomNameError('');
                                }}
                                placeholder="e.g., TN Visa, STEM OPT, L-1, O-1..."
                                className={`w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent border ${
                                    customNameError ? 'border-red-500 bg-red-50' : 'border-gray-300'
                                }`}
                            />
                            {customNameError && (
                                <p className="mt-1 text-sm text-red-600" role="alert">
                                    {customNameError}
                                </p>
                            )}
                        </div>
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
                                className={`w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent border ${
                                    dateError ? 'border-red-500 bg-red-50' : 'border-gray-300'
                                }`}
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
                                onChange={(e) => {
                                    setExpiryDate(e.target.value);
                                    setDateError('');
                                }}
                                className={`w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent border ${
                                    dateError ? 'border-red-500 bg-red-50' : 'border-gray-300'
                                }`}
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
