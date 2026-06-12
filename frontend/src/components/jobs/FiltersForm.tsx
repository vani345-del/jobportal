import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, X, Search } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../store';
import {
    fetchSkills,
    fetchIndustries,
    fetchFilteredJobRoles,
    fetchFilteredCompanies,
    selectSkills,
    selectIndustries,
    selectFilteredJobRoles,
    selectFilteredCompanies,
    selectFilters,
    selectFilteredJobRolesStatus,
    selectFilteredCompaniesStatus
} from '../../store/slices/jobsSlice';
import { geolocationService, type LocationSuggestion } from '../../services/geolocation.service';
import type { JobFilters } from '../../store/slices/jobsSlice';
import UpgradeModal from '../modals/UpgradeModal';
import { Crown } from 'lucide-react';

type Props = {
    open: boolean;
    onClose: () => void;
    onSave: (filters: JobFilters) => void;
    onUpgradeRequired?: () => void;
};

export default function FiltersForm({ open, onClose, onSave, onUpgradeRequired }: Props) {
    const dispatch = useDispatch<AppDispatch>();
    const currentFilters = useSelector(selectFilters);

    const currentPlan = useSelector((s: RootState) => s.billing?.currentPlan);
    const hasFilterFeature = Array.isArray(currentPlan?.features) && currentPlan.features.some((f: string) => 
        f.toLowerCase().includes('filter') || 
        f.toLowerCase().includes('12h') || 
        f.toLowerCase().includes('24h')
    );
    const planName = currentPlan?.name || '';
    const normalizedPlanName = (planName || 'free').toLowerCase();
    const isFree = normalizedPlanName === 'free';
    const isBasic = normalizedPlanName === 'basic';
    
    const hasAccessTo24h = hasFilterFeature || !isFree; // Basic and above
    const hasAccessTo12h = hasFilterFeature || (!isFree && !isBasic); // Premium and above
    const skillsDataRaw = useSelector(selectSkills);
    const industriesDataRaw = useSelector(selectIndustries);
    const companiesDataRaw = useSelector(selectFilteredCompanies);
    const jobRolesDataRaw = useSelector(selectFilteredJobRoles);

    // Ensure all data is always an array
    const skillsData = Array.isArray(skillsDataRaw) ? skillsDataRaw : [];
    const industriesData = Array.isArray(industriesDataRaw) ? industriesDataRaw : [];
    const companiesData = Array.isArray(companiesDataRaw) ? companiesDataRaw : [];
    const jobRolesData = Array.isArray(jobRolesDataRaw) ? jobRolesDataRaw : [];

    const filteredJobRolesStatus = useSelector(selectFilteredJobRolesStatus);
    const filteredCompaniesStatus = useSelector(selectFilteredCompaniesStatus);

    // Form state - initialize from Redux filters
    const [jobMode, setJobMode] = useState<string[]>([]);
    const [cityInput, setCityInput] = useState('');
    const [stateInput, setStateInput] = useState('');
    const [countyInput, setCountyInput] = useState('');
    const [locationSuggestions, setLocationSuggestions] = useState<LocationSuggestion[]>([]);
    const [showLocationSuggestions, setShowLocationSuggestions] = useState(false);
    const [activeLocationField, setActiveLocationField] = useState<'city' | 'state' | 'county' | null>(null);
    const [salaryMin, setSalaryMin] = useState<string>('');
    const [salaryMax, setSalaryMax] = useState<string>('');
    const [salaryCurrency, setSalaryCurrency] = useState<string>('All currencies');

    const [skillSearch, setSkillSearch] = useState('');
    const [industrySearch, setIndustrySearch] = useState('');
    const [roleSearch, setRoleSearch] = useState('');
    const [showIndustryDropdown, setShowIndustryDropdown] = useState(false);
    const [showSkillDropdown, setShowSkillDropdown] = useState(false);
    const [showRoleDropdown, setShowRoleDropdown] = useState(false);
    const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);

    const [selectedSkills, setSelectedSkills] = useState<number[]>([]);
    const [selectedIndustries, setSelectedIndustries] = useState<number[]>([]);
    const [selectedCompanies, setSelectedCompanies] = useState<number[]>([]);
    const [selectedJobRoles, setSelectedJobRoles] = useState<number[]>([]);
    const [companySearch, setCompanySearch] = useState('');

    const [jobLevels, setJobLevels] = useState<string[]>([]);
    const [classifications, setClassifications] = useState<string[]>([]);
    const [experienceMin, setExperienceMin] = useState<number>(0);
    const [experienceMax, setExperienceMax] = useState<number>(50);
    const [companySizeMin, setCompanySizeMin] = useState<number>(1);
    const [companySizeMax, setCompanySizeMax] = useState<number>(1000);



    const [postedWithin, setPostedWithin] = useState<string>('');

    const [validationErrors, setValidationErrors] = useState<string[]>([]);
    const [salaryRangeError, setSalaryRangeError] = useState<string>('');
    const [experienceRangeError, setExperienceRangeError] = useState<string>('');
    const [companySizeRangeError, setCompanySizeRangeError] = useState<string>('');
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [mounted, setMounted] = useState(false);
    const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const skillsInputRef = useRef<HTMLInputElement>(null);
    const industriesInputRef = useRef<HTMLInputElement>(null);
    const companiesInputRef = useRef<HTMLInputElement>(null);
    const jobRolesInputRef = useRef<HTMLInputElement>(null);

    const handleLockedFeatureClick = () => {
        if (onUpgradeRequired) {
            onClose();
            onUpgradeRequired();
        } else {
            setShowUpgradeModal(true);
        }
    };

    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    // Fetch master data on mount
    useEffect(() => {
        if (open) {
            console.log('🔍 Fetching master data...');
            dispatch(fetchSkills());
            dispatch(fetchIndustries());
            // Don't fetch filtered data here - it will be fetched when user selects industries
        }
    }, [open, dispatch]);

    // Debug: Log industries data when it changes
    useEffect(() => {
        console.log('📊 Industries data:', industriesData);
        console.log('📊 Is array?', Array.isArray(industriesData));
        console.log('📊 Length:', industriesData?.length);
    }, [industriesData]);

    // Load current filter values from Redux when opening
    useEffect(() => {
        if (open) {
            setJobMode(currentFilters.jobMode || []);
            const firstLocation = currentFilters.locations?.[0] || '';
            const parts = firstLocation
                .split(',')
                .map((part) => part.trim())
                .filter(Boolean);

            if (parts.length >= 3) {
                setCityInput(parts[0]);
                setStateInput(parts[1]);
                setCountyInput(parts.slice(2).join(', '));
            } else {
                setCityInput(currentFilters.locations?.[0] || '');
                setStateInput(currentFilters.locations?.[1] || '');
                setCountyInput(currentFilters.locations?.[2] || '');
            }
            setSalaryMin(currentFilters.salaryMin != null ? String(currentFilters.salaryMin) : '');
            setSalaryMax(currentFilters.salaryMax != null ? String(currentFilters.salaryMax) : '');
            setSalaryCurrency(currentFilters.salaryCurrency || 'All currencies');
            setSelectedSkills(currentFilters.skills || []);
            setSelectedIndustries(currentFilters.industries || []);
            setSelectedCompanies(currentFilters.companies || []);
            setSelectedJobRoles(currentFilters.jobRoles || []);
            setJobLevels(currentFilters.jobLevels || []);
            setClassifications(currentFilters.classifications || []);
            setExperienceMin(currentFilters.experienceMin ?? 0);
            setExperienceMax(currentFilters.experienceMax ?? 50);
            setCompanySizeMin(currentFilters.companySizeMin ?? 1);
            setCompanySizeMax(currentFilters.companySizeMax ?? 1000);


            if (currentFilters.postedWithinHours === 12) {
                setPostedWithin('12h');
            } else if (currentFilters.postedWithinHours === 24) {
                setPostedWithin('24h');
            } else if (currentFilters.postedWithinDays !== undefined) {
                const daysMap: Record<number, string> = {
                    0: 'Today',
                    1: 'Yesterday',
                    7: '1 week',
                    14: '2 weeks',
                    21: '3 weeks'
                };
                setPostedWithin(daysMap[currentFilters.postedWithinDays] || 'Anytime');
            } else {
                setPostedWithin('Anytime');
            }

            // Reset dropdown search inputs each time modal opens for clean UX.
            setSkillSearch('');
            setIndustrySearch('');
            setCompanySearch('');
            setRoleSearch('');
            setShowSkillDropdown(false);
            setShowIndustryDropdown(false);
            setShowCompanyDropdown(false);
            setShowRoleDropdown(false);
        }
    }, [open, currentFilters]);

    const formatLocationSuggestionLabel = (suggestion: LocationSuggestion): string => {
        const parts = [suggestion.city, suggestion.state, suggestion.county]
            .map((part) => (part || '').trim())
            .filter(Boolean);

        const uniqueParts = parts.filter((part, index) =>
            parts.findIndex((candidate) => candidate.toLowerCase() === part.toLowerCase()) === index,
        );

        return uniqueParts.join(', ') || suggestion.formatted;
    };

    const mergeUniqueSuggestions = (lists: LocationSuggestion[][]): LocationSuggestion[] => {
        const merged: LocationSuggestion[] = [];
        const seen = new Set<string>();

        for (const list of lists) {
            for (const suggestion of list) {
                const key = (suggestion.formatted || formatLocationSuggestionLabel(suggestion)).toLowerCase();
                if (seen.has(key)) continue;
                seen.add(key);
                merged.push(suggestion);
            }
        }

        return merged;
    };

    const handleLocationInputChange = (field: 'city' | 'state' | 'county', value: string) => {
        if (field === 'city') setCityInput(value);
        if (field === 'state') setStateInput(value);
        if (field === 'county') setCountyInput(value);

        setActiveLocationField(field);

        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
        }

        debounceTimerRef.current = setTimeout(async () => {
            if (value.trim().length < 2) {
                setLocationSuggestions([]);
                setShowLocationSuggestions(false);
                return;
            }

            const baseSuggestionsPromise = geolocationService.getSuggestions(value);
            const countySuggestionsPromise = geolocationService.getSuggestions(`${value} county`);

            const [baseSuggestions, countySuggestions] = await Promise.all([
                baseSuggestionsPromise,
                countySuggestionsPromise,
            ]);

            const merged = mergeUniqueSuggestions([baseSuggestions, countySuggestions]);

            const filtered = merged.filter((suggestion) => {
                if (field === 'city') return !!suggestion.city;
                if (field === 'state') return !!suggestion.state;
                return !!suggestion.county;
            });

            setLocationSuggestions(filtered);
            setShowLocationSuggestions(filtered.length > 0);
        }, 250);
    };

    const handleLocationSuggestionSelect = (suggestion: LocationSuggestion) => {
        const city = (suggestion.city || '').trim();
        const state = (suggestion.state || '').trim();
        const county = (suggestion.county || '').trim();

        // Avoid bad autofill values like county repeating city/state.
        const invalidCountyValues = new Set(
            [city, state].map((value) => value.toLowerCase()).filter(Boolean),
        );
        const safeCounty = county && !invalidCountyValues.has(county.toLowerCase()) ? county : '';

        // Always update the field the user is actively typing in.
        // Only auto-fill OTHER fields if they are currently empty —
        // this prevents a State search from overwriting a City value the user already entered.
        if (activeLocationField === 'city') {
            if (city) setCityInput(city);
            if (state && !stateInput.trim()) setStateInput(state);
            if (safeCounty && !countyInput.trim()) setCountyInput(safeCounty);
        } else if (activeLocationField === 'state') {
            if (state) setStateInput(state);
            if (city && !cityInput.trim()) setCityInput(city);
            if (safeCounty && !countyInput.trim()) setCountyInput(safeCounty);
        } else if (activeLocationField === 'county') {
            if (safeCounty) setCountyInput(safeCounty);
            else if (county) setCountyInput(county); // fallback: use raw county for the active field
            if (city && !cityInput.trim()) setCityInput(city);
            if (state && !stateInput.trim()) setStateInput(state);
        } else {
            // No active field (shouldn't happen) — fill all
            if (city) setCityInput(city);
            if (state) setStateInput(state);
            if (safeCounty) setCountyInput(safeCounty);
        }

        setShowLocationSuggestions(false);
        setLocationSuggestions([]);
    };

    useEffect(() => {
        return () => {
            if (debounceTimerRef.current) {
                clearTimeout(debounceTimerRef.current);
            }
        };
    }, []);

    // Toggle array helper
    function toggleArray<T>(arr: T[], v: T) {
        return arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
    }

    // Toggle skill
    const toggleSkill = (skillId: number) => {
        setSelectedSkills(toggleArray(selectedSkills, skillId));
    };

    // Toggle industry - CASCADING RESET
    const toggleIndustry = (industryId: number) => {
        const newIndustries = toggleArray(selectedIndustries, industryId);
        setSelectedIndustries(newIndustries);

        // Reset dependent filters
        setSelectedCompanies([]);
        setSelectedJobRoles([]);

        // Fetch new filtered master data based on ALL selected industries
        if (newIndustries.length > 0) {
            dispatch(fetchFilteredJobRoles({ industryIds: newIndustries }));
            dispatch(fetchFilteredCompanies(newIndustries));
        }
    };

    // Toggle company - CASCADING RESET AND REFETCH JOB ROLES
    const toggleCompany = (companyId: number) => {
        const newCompanies = toggleArray(selectedCompanies, companyId);
        setSelectedCompanies(newCompanies);

        console.log('🏢 Company toggled. New companies:', newCompanies);

        // Reset dependent filters (Roles)
        setSelectedJobRoles([]);

        // Fetch job roles filtered by selected companies
        if (newCompanies.length > 0) {
            console.log('🔍 Fetching job roles for companies:', newCompanies);
            dispatch(fetchFilteredJobRoles({ companyIds: newCompanies }));
        } else if (selectedIndustries.length > 0) {
            // If no companies selected, fall back to industry-based filtering
            console.log('🔍 Fetching job roles for industries:', selectedIndustries);
            dispatch(fetchFilteredJobRoles({ industryIds: selectedIndustries }));
        }
    };

    // Toggle job role
    const toggleJobRole = (roleId: number) => {
        setSelectedJobRoles(toggleArray(selectedJobRoles, roleId));
    };

    // Salary range validation handlers
    const handleSalaryMinChange = (value: string) => {
        setSalaryMin(value);
        const min = parseFloat(value);
        const max = salaryMax ? parseFloat(salaryMax) : null;

        if (value && min < 0) {
            setSalaryRangeError('Salary cannot be negative');
        } else if (min && max && min > max) {
            setSalaryRangeError('Minimum salary cannot exceed maximum salary');
        } else {
            setSalaryRangeError('');
        }
    };

    const handleSalaryMaxChange = (value: string) => {
        setSalaryMax(value);
        const min = salaryMin ? parseFloat(salaryMin) : null;
        const max = parseFloat(value);

        if (value && max < 0) {
            setSalaryRangeError('Salary cannot be negative');
        } else if (min && max && min > max) {
            setSalaryRangeError('Minimum salary cannot exceed maximum salary');
        } else {
            setSalaryRangeError('');
        }
    };

    // Experience range validation handlers
    const handleExperienceMinChange = (value: number) => {
        const newMin = Math.min(value, experienceMax);
        setExperienceMin(newMin);
        if (newMin > experienceMax) {
            setExperienceRangeError('Minimum experience cannot exceed maximum experience');
        } else {
            setExperienceRangeError('');
        }
    };

    const handleExperienceMaxChange = (value: number) => {
        const newMax = Math.max(value, experienceMin);
        setExperienceMax(newMax);
        if (experienceMin > newMax) {
            setExperienceRangeError('Minimum experience cannot exceed maximum experience');
        } else {
            setExperienceRangeError('');
        }
    };

    // Company size range validation handlers
    const handleCompanySizeMinChange = (value: number) => {
        const newMin = Math.min(value, companySizeMax);
        setCompanySizeMin(newMin);
        if (newMin > companySizeMax) {
            setCompanySizeRangeError('Minimum company size cannot exceed maximum company size');
        } else {
            setCompanySizeRangeError('');
        }
    };

    const handleCompanySizeMaxChange = (value: number) => {
        const newMax = Math.max(value, companySizeMin);
        setCompanySizeMax(newMax);
        if (companySizeMin > newMax) {
            setCompanySizeRangeError('Minimum company size cannot exceed maximum company size');
        } else {
            setCompanySizeRangeError('');
        }
    };

    // Map Posted Within selection to days
    const mapPostedWithinToDays = (selection: string): number | undefined => {
        const mapping: Record<string, number> = {
            'Today': 0,
            'Yesterday': 1,
            '1 week': 7,
            '2 weeks': 14,
            '3 weeks': 21,
        };
        // 'Anytime' and unrecognized values return undefined (no filter)
        return mapping[selection];
    };

    // Validate form
    const validateForm = (): boolean => {
        const errors: string[] = [];

        // Validate salary range
        const minSalary = salaryMin ? parseFloat(salaryMin) : null;
        const maxSalary = salaryMax ? parseFloat(salaryMax) : null;
        if (minSalary !== null && maxSalary !== null && minSalary > maxSalary) {
            errors.push('Minimum salary cannot exceed maximum salary');
        }

        // Validate experience range
        if (experienceMin > experienceMax) {
            errors.push('Minimum experience cannot exceed maximum experience');
        }

        // Validate company size range
        if (companySizeMin > companySizeMax) {
            errors.push('Minimum company size cannot exceed maximum company size');
        }

        setValidationErrors(errors);
        return errors.length === 0;
    };

    // Handle form submission
    function handleSave() {
        if (!validateForm()) {
            return;
        }

        const filters: JobFilters = {};
        if (jobMode.length) filters.jobMode = jobMode;
        const locationParts = [cityInput.trim(), stateInput.trim(), countyInput.trim()];
        if (locationParts.some(Boolean)) {
            filters.locations = locationParts;
        }
        if (salaryMin) filters.salaryMin = parseFloat(salaryMin);
        if (salaryMax) filters.salaryMax = parseFloat(salaryMax);
        if (salaryCurrency && salaryCurrency !== 'All currencies') filters.salaryCurrency = salaryCurrency;
        if (selectedSkills.length) {
            filters.skills = selectedSkills;
            // Send skill names (text[]) for the SP p_skills parameter
            filters.skillNames = selectedSkills
                .map((id) => skillsData.find((s) => s.id === id)?.skill_name)
                .filter((name): name is string => !!name);
        }
        if (selectedIndustries.length) filters.industries = selectedIndustries;
        if (selectedCompanies.length) filters.companies = selectedCompanies;
        if (selectedJobRoles.length) filters.jobRoles = selectedJobRoles;
        if (selectedJobRoles.length) {
            filters.jobRoleLabels = selectedJobRoles
                .map((id) => jobRolesData.find((r) => r.id === id)?.role_name)
                .filter((name): name is string => !!name);
        }
        if (jobLevels.length) filters.jobLevels = jobLevels;
        if (classifications.length) filters.classifications = classifications;
        if (experienceMin > 0) filters.experienceMin = experienceMin;
        if (experienceMax < 50) filters.experienceMax = experienceMax;
        if (companySizeMin > 1) filters.companySizeMin = companySizeMin;
        if (companySizeMax < 1000) filters.companySizeMax = companySizeMax;
        const days = mapPostedWithinToDays(postedWithin);
        if (days !== undefined) filters.postedWithinDays = days;
        if (postedWithin === '12h') filters.postedWithinHours = 12;
        if (postedWithin === '24h') filters.postedWithinHours = 24;
        if (currentFilters.searchString) filters.searchString = currentFilters.searchString;

        onSave(filters);
        onClose();
    }

    // Handle cancel
    const handleCancel = () => {
        setValidationErrors([]);
        onClose();
    };

    // Handle clear all filters
    const handleClearAll = () => {
        // Reset all form state
        setJobMode([]);
        setClassifications([]);
        setCityInput('');
        setStateInput('');
        setCountyInput('');
        setLocationSuggestions([]);
        setShowLocationSuggestions(false);
        setActiveLocationField(null);
        setSalaryMin('');
        setSalaryMax('');
        setSalaryCurrency('All currencies');
        setSelectedSkills([]);
        setSelectedIndustries([]);
        setSelectedCompanies([]);
        setSelectedJobRoles([]);
        setJobLevels([]);
        setExperienceMin(0);
        setExperienceMax(50);
        setCompanySizeMin(1);
        setCompanySizeMax(1000);
        setPostedWithin('');
        setValidationErrors([]);
        setSalaryRangeError('');
        setExperienceRangeError('');
        setCompanySizeRangeError('');
        setSkillSearch('');
        setIndustrySearch('');
        setCompanySearch('');
        setRoleSearch('');

        // Save empty filters and close
        onSave({});
        onClose();
    };

    if (!open) return null;

    const modal = (
        <div className="fixed inset-0 z-[10000] flex items-start justify-center px-4 py-8">
            <div className="absolute inset-0 bg-black/40" onClick={handleCancel} />

            <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-xl p-6 overflow-auto max-h-[90vh]">
                <div className="flex flex-wrap items-center justify-between mb-4 gap-y-3">
                    <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
                        <div className="flex items-center gap-3">
                            <button onClick={handleCancel} className="p-2 -ml-2 rounded-md hover:bg-gray-100">
                                <ChevronLeft />
                            </button>
                            <h3 className="text-lg font-bold">Filters</h3>
                        </div>
                        <button onClick={handleClearAll} className="sm:hidden text-sm font-medium text-red-600">Clear All</button>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-end">
                        <button onClick={handleClearAll} className="hidden sm:block px-4 py-2 rounded-lg font-medium text-red-600 hover:bg-red-50 border border-red-200">Clear all filters</button>
                        <button onClick={handleCancel} className="hidden sm:block px-4 py-2 rounded-lg font-medium text-gray-700 hover:bg-gray-100">Cancel</button>
                        <button onClick={handleSave} className="w-full sm:w-auto flex-1 sm:flex-none bg-[#059669] text-white px-4 py-2 rounded-lg font-bold text-center">Update</button>
                    </div>
                </div>

                {validationErrors.length > 0 && (
                    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                        {validationErrors.map((error, idx) => (
                            <p key={idx} className="text-sm text-red-600">{error}</p>
                        ))}
                    </div>
                )}

                <div className="space-y-6">
                    <div>
                        <p className="text-sm font-bold text-gray-500 mb-3">Basic Job Criteria</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="border rounded-lg p-4 bg-white">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold text-gray-600">Work Type</label>
                                    <button onClick={() => setJobMode([])} className="text-xs text-[#059669] flex items-center gap-1">Clear <div className="w-4 h-4 rounded-full bg-green-50 flex items-center justify-center">🖌️</div></button>
                                </div>
                                <div className="mt-2 grid grid-cols-2 gap-2">
                                    {['Remote', 'Hybrid', 'Onsite', 'Full Time', 'Part Time', 'Contract', 'Internship'].map(mode => (
                                        <label key={mode} className="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={jobMode.includes(mode)}
                                                onChange={() => setJobMode(toggleArray(jobMode, mode))}
                                                className="w-4 h-4 border-gray-300 rounded text-[#059669] focus:ring-[#059669]"
                                            />
                                            <span className="text-sm text-gray-600">{mode}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="border rounded-lg p-4 bg-white">
                                <label className="text-xs font-semibold text-gray-600">Location</label>
                                <div className="mt-2 relative">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                        <input
                                            value={cityInput}
                                            onChange={(e) => handleLocationInputChange('city', e.target.value)}
                                            onFocus={() => {
                                                setActiveLocationField('city');
                                                if (locationSuggestions.length > 0) setShowLocationSuggestions(true);
                                            }}
                                            onBlur={() => setTimeout(() => setShowLocationSuggestions(false), 150)}
                                            placeholder="City"
                                            className="border rounded-md h-10 px-3 text-sm focus:border-[#059669] outline-none"
                                        />
                                        <input
                                            value={stateInput}
                                            onChange={(e) => handleLocationInputChange('state', e.target.value)}
                                            onFocus={() => {
                                                setActiveLocationField('state');
                                                if (locationSuggestions.length > 0) setShowLocationSuggestions(true);
                                            }}
                                            onBlur={() => setTimeout(() => setShowLocationSuggestions(false), 150)}
                                            placeholder="State"
                                            className="border rounded-md h-10 px-3 text-sm focus:border-[#059669] outline-none"
                                        />
                                        <input
                                            value={countyInput}
                                            onChange={(e) => handleLocationInputChange('county', e.target.value)}
                                            onFocus={() => {
                                                setActiveLocationField('county');
                                                if (locationSuggestions.length > 0) setShowLocationSuggestions(true);
                                            }}
                                            onBlur={() => setTimeout(() => setShowLocationSuggestions(false), 150)}
                                            placeholder="County"
                                            className="border rounded-md h-10 px-3 text-sm focus:border-[#059669] outline-none"
                                        />
                                    </div>

                                    {showLocationSuggestions && locationSuggestions.length > 0 && (
                                        <div className="absolute z-20 w-full mt-1 bg-white border rounded-md shadow-lg max-h-56 overflow-y-auto">
                                            {locationSuggestions.map((suggestion, idx) => (
                                                <button
                                                    key={`${suggestion.formatted}-${idx}`}
                                                    onMouseDown={(e) => {
                                                        e.preventDefault();
                                                        handleLocationSuggestionSelect(suggestion);
                                                    }}
                                                    className="w-full text-left px-3 py-2 hover:bg-gray-100 text-sm"
                                                >
                                                    {formatLocationSuggestionLabel(suggestion)}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {activeLocationField && (
                                        <p className="mt-1 text-[11px] text-gray-400">Suggestions: city/state/county-style results from Geoapify</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div>
                        <p className="text-sm font-bold text-gray-500 mb-3">Compensation & sponsorship</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="border rounded-lg p-4 bg-white">
                                <label className="text-xs font-semibold text-gray-600">Salary</label>
                                <div className="mt-2 flex gap-2 w-full">
                                    <input
                                        type="number"
                                        value={salaryMin}
                                        onChange={(e) => handleSalaryMinChange(e.target.value)}
                                        placeholder="Min Salary"
                                        min="0"
                                        className={`flex-1 min-w-0 border rounded-md h-10 px-3 text-sm bg-white ${salaryRangeError ? 'border-red-300' : ''}`}
                                    />
                                    <div className="flex items-center text-gray-300">...</div>
                                    <input
                                        type="number"
                                        value={salaryMax}
                                        onChange={(e) => handleSalaryMaxChange(e.target.value)}
                                        placeholder="Max Salary"
                                        min="0"
                                        className={`flex-1 min-w-0 border rounded-md h-10 px-3 text-sm bg-white ${salaryRangeError ? 'border-red-300' : ''}`}
                                    />
                                </div>
                                {salaryRangeError && (
                                    <p className="text-xs text-red-600 mt-1">{salaryRangeError}</p>
                                )}
                                <select
                                    value={salaryCurrency}
                                    onChange={(e) => setSalaryCurrency(e.target.value)}
                                    className="w-full mt-2 border rounded-md h-10 px-3 text-sm focus:border-[#059669] outline-none"
                                >
                                    <option value="All currencies">All currencies</option>
                                    <option value="USD">USD ($)</option>
                                    <option value="INR">INR (₹)</option>
                                    <option value="EUR">EUR (€)</option>
                                    <option value="GBP">GBP (£)</option>
                                    <option value="CAD">CAD ($)</option>
                                    <option value="AUD">AUD ($)</option>
                                </select>
                            </div>

                            <div className="border rounded-lg p-4 bg-white">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold text-gray-600">Job Types</label>
                                    <button onClick={() => setJobLevels([])} className="text-xs text-[#059669] flex items-center gap-1">Clear <div className="w-4 h-4 rounded-full bg-green-50 flex items-center justify-center">🖌️</div></button>
                                </div>
                                <div className="mt-3 grid grid-cols-2 gap-3">
                                    {[
                                        { id: 'Director', label: 'Director' },
                                        { id: 'Entry', label: 'Entry' },
                                        { id: 'Executive', label: 'Executive' },
                                        { id: 'Lead', label: 'Lead' },
                                        { id: 'Manager', label: 'Manager' },
                                        { id: 'Mid', label: 'Mid' },
                                        { id: 'Senior', label: 'Senior' }
                                    ].map((type) => (
                                        <label key={type.id} className="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={jobLevels.includes(type.id)}
                                                onChange={() => setJobLevels(toggleArray(jobLevels, type.id))}
                                                className="w-4 h-4 border-gray-300 rounded text-[#059669] focus:ring-[#059669]"
                                            />
                                            <span className="text-sm text-gray-600">{type.label}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div>
                        <p className="text-sm font-bold text-gray-500 mb-3">Areas of Interest</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="border rounded-lg p-4 bg-white">
                                <label className="text-xs font-semibold text-gray-600">Skills</label>
                                <div className="mt-2 relative">
                                    <div className="flex items-center gap-2 border rounded-md px-3 py-2">
                                        <input
                                            ref={skillsInputRef}
                                            value={skillSearch}
                                            onChange={(e) => setSkillSearch(e.target.value)}
                                            onFocus={() => setShowSkillDropdown(true)}
                                            onBlur={() => setTimeout(() => setShowSkillDropdown(false), 250)}
                                            placeholder="Search the skils"
                                            className="flex-1 outline-none text-sm"
                                        />
                                        <Search size={16} className="text-gray-400" />
                                    </div>
                                    {showSkillDropdown && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                                            {skillsData.filter(s => s.skill_name.toLowerCase().includes(skillSearch.toLowerCase())).map((skill) => {
                                                const isSelected = selectedSkills.includes(skill.id);
                                                return (
                                                    <button
                                                        key={skill.id}
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                            toggleSkill(skill.id);
                                                            setSkillSearch('');
                                                            setShowSkillDropdown(false);
                                                            skillsInputRef.current?.blur();
                                                        }}
                                                        className={`w-full text-left px-3 py-2 hover:bg-gray-100 text-sm flex items-center justify-between ${isSelected ? 'bg-blue-50 text-blue-600' : ''}`}
                                                    >
                                                        <span>{skill.skill_name}</span>
                                                        {isSelected && <span className="text-xs font-semibold">✓ Selected</span>}
                                                    </button>
                                                );
                                            })}
                                            {skillsData.filter(s => s.skill_name.toLowerCase().includes(skillSearch.toLowerCase())).length === 0 && (
                                                <div className="px-3 py-2 text-sm text-gray-500">No skills found</div>
                                            )}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap gap-2 mt-3">
                                        {selectedSkills.map(id => {
                                            const skill = skillsData.find(s => s.id === id);
                                            return skill ? (
                                                <span key={id} className="px-3 py-1.5 rounded-lg border border-gray-100 flex items-center gap-2 text-sm text-gray-700 bg-gray-50">
                                                    {skill.skill_name}
                                                    <button onClick={() => toggleSkill(id)}><X size={14} className="text-gray-400 hover:text-gray-600" /></button>
                                                </span>
                                            ) : null;
                                        })}
                                    </div>
                                </div>
                            </div>

                            <div className="border rounded-lg p-4 bg-white">
                                <label className="text-xs font-semibold text-gray-600">Industries</label>
                                <div className="mt-2 relative">
                                    <div className="flex items-center gap-2 border rounded-md px-3 py-2">
                                        <input
                                            ref={industriesInputRef}
                                            value={industrySearch}
                                            onChange={(e) => setIndustrySearch(e.target.value)}
                                            onFocus={() => setShowIndustryDropdown(true)}
                                            onBlur={() => setTimeout(() => setShowIndustryDropdown(false), 250)}
                                            placeholder="Search the industry"
                                            className="flex-1 outline-none text-sm"
                                        />
                                        <Search size={16} className="text-gray-400" />
                                    </div>
                                    {showIndustryDropdown && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                                            {industriesData.length > 0 ? (
                                                industriesData.filter(i => i.industry_name.toLowerCase().includes(industrySearch.toLowerCase())).map((industry) => {
                                                    const isSelected = selectedIndustries.includes(industry.id);
                                                    return (
                                                        <button
                                                            key={industry.id}
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                toggleIndustry(industry.id);
                                                                setIndustrySearch('');
                                                                setShowIndustryDropdown(false);
                                                                industriesInputRef.current?.blur();
                                                            }}
                                                            className={`w-full text-left px-3 py-2 hover:bg-gray-100 text-sm flex items-center justify-between ${isSelected ? 'bg-blue-50 text-blue-600' : ''}`}
                                                        >
                                                            <span>{industry.industry_name}</span>
                                                            {isSelected && <span className="text-xs font-semibold">✓ Selected</span>}
                                                        </button>
                                                    );
                                                })
                                            ) : (
                                                <div className="px-3 py-2 text-sm text-gray-500">
                                                    No industries found
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap gap-2 mt-3">
                                        {selectedIndustries.map(id => {
                                            const ind = industriesData.find(i => i.id === id);
                                            return ind ? (
                                                <span key={id} className="px-3 py-1.5 rounded-lg border border-gray-100 flex items-center gap-2 text-sm text-gray-700 bg-gray-50">
                                                    {ind.industry_name}
                                                    <button onClick={() => toggleIndustry(id)}><X size={14} className="text-gray-400 hover:text-gray-600" /></button>
                                                </span>
                                            ) : null;
                                        })}
                                    </div>
                                </div>
                            </div>
                            <div className="border rounded-lg p-4 bg-white">
                                <label className="text-xs font-semibold text-gray-600">Companies</label>
                                {filteredCompaniesStatus === 'loading' && (
                                    <p className="text-xs text-gray-400 mt-1">Loading companies...</p>
                                )}
                                <div className="mt-2 relative">
                                    <div className="flex items-center gap-2 border rounded-md px-3 py-2">
                                        <input
                                            ref={companiesInputRef}
                                            value={companySearch}
                                            onChange={(e) => setCompanySearch(e.target.value)}
                                            onFocus={() => selectedIndustries.length > 0 && setShowCompanyDropdown(true)}
                                            onBlur={() => setTimeout(() => setShowCompanyDropdown(false), 250)}
                                            placeholder={selectedIndustries.length > 0 ? "Search in industry..." : "Select industry first"}
                                            disabled={selectedIndustries.length === 0 || filteredCompaniesStatus === 'loading'}
                                            className="flex-1 outline-none text-sm disabled:bg-gray-50 disabled:text-gray-400"
                                        />
                                        <Search size={16} className="text-gray-400" />
                                    </div>
                                    {showCompanyDropdown && selectedIndustries.length > 0 && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                                            {companiesData.filter(c => c.company_name.toLowerCase().includes(companySearch.toLowerCase())).map((company) => {
                                                const isSelected = selectedCompanies.includes(company.id);
                                                return (
                                                    <button
                                                        key={company.id}
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                            toggleCompany(company.id);
                                                            setCompanySearch('');
                                                            setShowCompanyDropdown(false);
                                                            companiesInputRef.current?.blur();
                                                        }}
                                                        className={`w-full text-left px-3 py-2 hover:bg-gray-100 text-sm flex items-center justify-between ${isSelected ? 'bg-blue-50 text-blue-600' : ''}`}
                                                    >
                                                        <span>{company.company_name}</span>
                                                        {isSelected && <span className="text-xs font-semibold">✓ Selected</span>}
                                                    </button>
                                                );
                                            })}
                                            {companiesData.filter(c => c.company_name.toLowerCase().includes(companySearch.toLowerCase())).length === 0 && (
                                                <div className="px-3 py-2 text-sm text-gray-500">No companies found</div>
                                            )}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap gap-2 mt-3">
                                        {selectedCompanies.map(id => {
                                            const cmp = companiesData.find(c => c.id === id);
                                            return cmp ? (
                                                <span key={id} className="px-3 py-1.5 rounded-lg border border-gray-100 flex items-center gap-2 text-sm text-gray-700 bg-gray-50">
                                                    {cmp.company_name}
                                                    <button onClick={() => toggleCompany(id)}><X size={14} className="text-gray-400 hover:text-gray-600" /></button>
                                                </span>
                                            ) : null;
                                        })}
                                    </div>
                                </div>
                            </div>
                            <div className="border rounded-lg p-4 bg-white">
                                <label className="text-xs font-semibold text-gray-600">Job Roles</label>
                                {filteredJobRolesStatus === 'loading' && (
                                    <p className="text-xs text-gray-400 mt-1">Loading job roles...</p>
                                )}
                                <div className="mt-2 relative">
                                    <div className="flex items-center gap-2 border rounded-md px-3 py-2">
                                        <input
                                            ref={jobRolesInputRef}
                                            value={roleSearch}
                                            onChange={(e) => setRoleSearch(e.target.value)}
                                            onFocus={() => selectedIndustries.length > 0 && setShowRoleDropdown(true)}
                                            onBlur={() => setTimeout(() => setShowRoleDropdown(false), 250)}
                                            placeholder={selectedIndustries.length > 0 ? "Roles in industry..." : "Select industry first"}
                                            disabled={selectedIndustries.length === 0 || filteredJobRolesStatus === 'loading'}
                                            className="flex-1 outline-none text-sm disabled:bg-gray-50 disabled:text-gray-400"
                                        />
                                        <Search size={16} className="text-gray-400" />
                                    </div>
                                    {showRoleDropdown && selectedIndustries.length > 0 && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                                            {jobRolesData.filter(r => r.role_name.toLowerCase().includes(roleSearch.toLowerCase())).map((role) => {
                                                const isSelected = selectedJobRoles.includes(role.id);
                                                return (
                                                    <button
                                                        key={role.id}
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                            toggleJobRole(role.id);
                                                            setRoleSearch('');
                                                            setShowRoleDropdown(false);
                                                            jobRolesInputRef.current?.blur();
                                                        }}
                                                        className={`w-full text-left px-3 py-2 hover:bg-gray-100 text-sm flex items-center justify-between ${isSelected ? 'bg-blue-50 text-blue-600' : ''}`}
                                                    >
                                                        <span>{role.role_name}</span>
                                                        {isSelected && <span className="text-xs font-semibold">✓ Selected</span>}
                                                    </button>
                                                );
                                            })}
                                            {jobRolesData.filter(r => r.role_name.toLowerCase().includes(roleSearch.toLowerCase())).length === 0 && (
                                                <div className="px-3 py-2 text-sm text-gray-500">
                                                    {selectedCompanies.length > 0
                                                        ? 'No job roles found for selected companies. Try selecting different companies or check if jobs have role data.'
                                                        : 'No job roles found'}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap gap-2 mt-3">
                                        {selectedJobRoles.map(id => {
                                            const role = jobRolesData.find(r => r.id === id);
                                            return role ? (
                                                <span key={id} className="px-3 py-1.5 rounded-lg border border-gray-100 flex items-center gap-2 text-sm text-gray-700 bg-gray-50">
                                                    {role.role_name}
                                                    <button onClick={() => toggleJobRole(id)}><X size={14} className="text-gray-400 hover:text-gray-600" /></button>
                                                </span>
                                            ) : null;
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Classifications - full width */}
                    <div className="border rounded-lg p-4 bg-white">
                        <div className="flex items-center justify-between mb-3">
                            <label className="text-sm font-bold text-gray-800">Classifications</label>
                            <button onClick={() => setClassifications([])} className="text-xs text-[#059669] flex items-center gap-1">Clear <div className="w-4 h-4 rounded-full bg-green-50 flex items-center justify-center">🖌️</div></button>
                        </div>
                        
                        {(() => {
                            const CLASS_MAP: Record<string, string> = {
                                'H1B Sponsored': 'is_h1b_sponsored', 'Sponsored (any)': 'is_sponsored', 'OPT / CPT': 'is_opt_cpt', 'TN Visa': 'is_tn_visa', 'E-3 Visa': 'is_e3_visa', 'J-1 Visa': 'is_j1_visa', 'Green Card (PERM)': 'is_green_card',
                                'W-2': 'is_w2', 'C2C': 'is_c2c', 'Contract': 'is_contract_job', 'Contract-to-Hire': 'is_contract_to_hire', 'Freelance': 'is_freelance_job', 'Prime Vendor': 'is_prime_vendor', 'Staffing': 'is_staffing',
                                'Startup': 'is_startup_job', 'Non-Profit': 'is_non_profit_job', 'University': 'is_university_job', 'Government': 'is_government', 'Datacenter Jobs': 'is_datacenter_job',
                                'Security Clearance': 'is_security_clearance_required', 'Veterans Eligible': 'is_veterans_eligible'
                            };
                            return (
                                <>
                        {/* Visa / Sponsorship */}
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Visa / Sponsorship</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-4">
                            {['H1B Sponsored', 'Sponsored (any)', 'OPT / CPT', 'TN Visa', 'E-3 Visa', 'J-1 Visa', 'Green Card (PERM)'].map(item => (
                                <label key={item} className="flex items-center gap-2">
                                    <input type="checkbox" checked={classifications.includes(CLASS_MAP[item] || item)} onChange={() => setClassifications(toggleArray(classifications, CLASS_MAP[item] || item))} className="w-3.5 h-3.5 border-gray-300 rounded text-[#059669] focus:ring-[#059669]" />
                                    <span className="text-xs text-gray-600">{item}</span>
                                </label>
                            ))}
                        </div>

                        {/* Work Arrangement */}
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Work Arrangement</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-4">
                            {['W-2', 'C2C', 'Contract', 'Contract-to-Hire', 'Freelance', 'Prime Vendor', 'Staffing'].map(item => (
                                <label key={item} className="flex items-center gap-2">
                                    <input type="checkbox" checked={classifications.includes(CLASS_MAP[item] || item)} onChange={() => setClassifications(toggleArray(classifications, CLASS_MAP[item] || item))} className="w-3.5 h-3.5 border-gray-300 rounded text-[#059669] focus:ring-[#059669]" />
                                    <span className="text-xs text-gray-600">{item}</span>
                                </label>
                            ))}
                        </div>

                        {/* Company / Sector */}
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Company / Sector</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-4">
                            {['Startup', 'Non-Profit', 'University', 'Government', 'Datacenter Jobs'].map(item => (
                                <label key={item} className="flex items-center gap-2">
                                    <input type="checkbox" checked={classifications.includes(CLASS_MAP[item] || item)} onChange={() => setClassifications(toggleArray(classifications, CLASS_MAP[item] || item))} className="w-3.5 h-3.5 border-gray-300 rounded text-[#059669] focus:ring-[#059669]" />
                                    <span className="text-xs text-gray-600">{item}</span>
                                </label>
                            ))}
                        </div>

                        {/* Special Requirements */}
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Special Requirements</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                            {['Security Clearance', 'Veterans Eligible'].map(item => (
                                <label key={item} className="flex items-center gap-2">
                                    <input type="checkbox" checked={classifications.includes(CLASS_MAP[item] || item)} onChange={() => setClassifications(toggleArray(classifications, CLASS_MAP[item] || item))} className="w-3.5 h-3.5 border-gray-300 rounded text-[#059669] focus:ring-[#059669]" />
                                    <span className="text-xs text-gray-600">{item}</span>
                                </label>
                            ))}
                        </div>
                        </>
                        );
                        })()}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="border rounded-lg p-4 bg-white">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-gray-600">Experience Level</label>
                                <button onClick={() => { setExperienceMin(0); setExperienceMax(50); setExperienceRangeError(''); }} className="text-xs text-[#059669] flex items-center gap-1">Clear <div className="w-4 h-4 rounded-full bg-green-50 flex items-center justify-center">🖌️</div></button>
                            </div>
                            <div className="mt-2">
                                <p className="text-[11px] text-gray-400 mb-2">{experienceMin} - {experienceMax} years</p>
                                {experienceRangeError && (
                                    <p className="text-xs text-red-600 mb-2">{experienceRangeError}</p>
                                )}
                                <div className="relative h-6 flex items-center">
                                    <div className="absolute w-full h-1 bg-gray-100 rounded-full" />
                                    <div
                                        className="absolute h-1 bg-[#059669] rounded-full"
                                        style={{
                                            left: `${(experienceMin / 50) * 100}%`,
                                            right: `${100 - (experienceMax / 50) * 100}%`
                                        }}
                                    />
                                    <input
                                        type="range"
                                        min="0"
                                        max="50"
                                        value={experienceMin}
                                        onChange={(e) => handleExperienceMinChange(parseInt(e.target.value))}
                                        className="absolute w-full pointer-events-none appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#059669] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow"
                                    />
                                    <input
                                        type="range"
                                        min="0"
                                        max="50"
                                        value={experienceMax}
                                        onChange={(e) => handleExperienceMaxChange(parseInt(e.target.value))}
                                        className="absolute w-full pointer-events-none appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#059669] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div>
                        <p className="text-sm font-bold text-gray-500 mb-3">Company Details</p>
                        <div className="grid grid-cols-1 gap-4">
                            <div className="border rounded-lg p-4 bg-white">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold text-gray-600">Company size</label>
                                    <button onClick={() => { setCompanySizeMin(1); setCompanySizeMax(1000); setCompanySizeRangeError(''); }} className="text-xs text-[#059669] flex items-center gap-1">Clear <div className="w-4 h-4 rounded-full bg-green-50 flex items-center justify-center">🖌️</div></button>
                                </div>
                                <div className="mt-2">
                                    <p className="text-[11px] text-gray-400 mb-2">{companySizeMin} - {companySizeMax === 1000 ? '1000+' : companySizeMax} employees</p>
                                    {companySizeRangeError && (
                                        <p className="text-xs text-red-600 mb-2">{companySizeRangeError}</p>
                                    )}
                                    <div className="relative h-6 flex items-center">
                                        <div className="absolute w-full h-1 bg-gray-100 rounded-full" />
                                        <div
                                            className="absolute h-1 bg-[#059669] rounded-full"
                                            style={{
                                                left: `${(companySizeMin / 1000) * 100}%`,
                                                right: `${100 - (companySizeMax / 1000) * 100}%`
                                            }}
                                        />
                                        <input
                                            type="range"
                                            min="1"
                                            max="1000"
                                            value={companySizeMin}
                                            onChange={(e) => handleCompanySizeMinChange(parseInt(e.target.value))}
                                            className="absolute w-full pointer-events-none appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#059669] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow"
                                        />
                                        <input
                                            type="range"
                                            min="1"
                                            max="1000"
                                            value={companySizeMax}
                                            onChange={(e) => handleCompanySizeMaxChange(parseInt(e.target.value))}
                                            className="absolute w-full pointer-events-none appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#059669] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow"
                                        />
                                    </div>
                                </div>
                            </div>

                        </div>
                    </div>



                    <div>
                        <p className="text-sm font-bold text-gray-500 mb-3">Posted</p>
                        <div className="flex flex-wrap gap-2">
                            {['Anytime', 'Today', 'Yesterday', '1 week', '2 weeks', '3 weeks'].map((time) => (
                                <button
                                    key={time}
                                    onClick={() => setPostedWithin(time)}
                                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all border ${postedWithin === time
                                        ? 'bg-[#059669]/10 text-[#059669] border-[#059669]/20'
                                        : 'bg-white text-gray-600 border-gray-100 hover:border-gray-200'
                                        }`}
                                >
                                    {time}
                                </button>
                            ))}
                            {hasAccessTo12h ? (
                                <button
                                    onClick={() => setPostedWithin('12h')}
                                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all border ${postedWithin === '12h'
                                        ? 'bg-[#059669]/10 text-[#059669] border-[#059669]/20'
                                        : 'bg-white text-gray-600 border-gray-100 hover:border-gray-200'
                                        }`}
                                >
                                    12h
                                </button>
                            ) : (
                                <button
                                    onClick={handleLockedFeatureClick}
                                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-sm bg-gradient-to-r from-[#FFF9E6] to-[#FFF1C2] border border-[#FBE38E] text-[#9D710E] hover:from-[#FFF1C2] hover:to-[#FFEA9E] hover:border-[#F5D466]"
                                >
                                    12h <Crown size={14} className="text-[#D99A1C] ml-0.5" fill="currentColor" />
                                </button>
                            )}

                            {hasAccessTo24h ? (
                                <button
                                    onClick={() => setPostedWithin('24h')}
                                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all border ${postedWithin === '24h'
                                        ? 'bg-[#059669]/10 text-[#059669] border-[#059669]/20'
                                        : 'bg-white text-gray-600 border-gray-100 hover:border-gray-200'
                                        }`}
                                >
                                    24h
                                </button>
                            ) : (
                                <button
                                    onClick={handleLockedFeatureClick}
                                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-sm bg-gradient-to-r from-[#FFF9E6] to-[#FFF1C2] border border-[#FBE38E] text-[#9D710E] hover:from-[#FFF1C2] hover:to-[#FFEA9E] hover:border-[#F5D466]"
                                >
                                    24h <Crown size={14} className="text-[#D99A1C] ml-0.5" fill="currentColor" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    if (!mounted) return null;

    return (
        <>
            {createPortal(modal, document.body)}
            <UpgradeModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                featureType="filters"
            />
        </>
    );
}
