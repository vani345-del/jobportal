import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Building2, ChevronDown, Calendar } from 'lucide-react';
import axios from 'axios';
import { API_ENDPOINTS, getApiUrl } from '../../../../config/api';
import type { BenefitsFormData } from './types';
import LocationInput from '../../common/LocationInput';

interface Step1Props {
    formData: BenefitsFormData;
    setFormData: React.Dispatch<React.SetStateAction<BenefitsFormData>>;
    companyName: string;
}

const DEPARTMENT_OPTIONS = [
    'Engineering', 'Product', 'Design', 'Marketing', 'Sales',
    'Human Resources', 'Finance', 'Operations', 'Legal', 'Customer Support',
    'Data Science', 'DevOps', 'Quality Assurance', 'Other',
];

const GENDER_OPTIONS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];

const EMPLOYMENT_TYPE_OPTIONS = [
    'Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance',
];

const Step1RoleDetails: React.FC<Step1Props> = ({ formData, setFormData, companyName }) => {
    const handleChange = (field: keyof BenefitsFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    // --- Date validation state ---
    const [dateErrors, setDateErrors] = useState<{ startDate?: string; endDate?: string }>({});
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const MIN_DATE = '1950-01-01';

    const isValidDateString = (dateStr: string): boolean => {
        if (!dateStr) return false;
        const d = new Date(dateStr);
        return !isNaN(d.getTime()) && dateStr.match(/^\d{4}-\d{2}-\d{2}$/) !== null;
    };

    const validateStartDate = (value: string): string | undefined => {
        if (!value) return 'Start date is required';
        if (!isValidDateString(value)) return 'Please enter a valid date';
        if (value < MIN_DATE) return 'Start date cannot be before 1950';
        if (value > today) return 'Start date cannot be in the future';
        return undefined;
    };

    const validateEndDate = (value: string, startDate: string): string | undefined => {
        if (!formData.currentlyWorking) {
            if (!value) return 'End date is required';
            if (!isValidDateString(value)) return 'Please enter a valid date';
            if (value < MIN_DATE) return 'Please enter a valid end date';
            if (value > today) return 'End date cannot be in the future';
            if (startDate && value < startDate) return 'End date must be after start date';
        }
        return undefined;
    };

    // Auto-calculate total company experience
    const calculateCompanyExperience = useCallback((startDate: string, endDate: string | null, currentlyWorking: boolean): number => {
        if (!startDate || !isValidDateString(startDate)) return 0;
        const start = new Date(startDate);
        let end: Date;
        if (currentlyWorking) {
            end = new Date();
        } else {
            if (!endDate || !isValidDateString(endDate)) return 0;
            end = new Date(endDate);
        }
        if (end < start) return 0;
        let totalMonths = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
        if (end.getDate() < start.getDate()) totalMonths = Math.max(0, totalMonths - 1);
        const years = Math.floor(totalMonths / 12);
        const months = totalMonths % 12;
        return parseFloat(`${years}.${months}`);
    }, []);

    const formatExperienceDisplay = (exp: number): string => {
        const str = exp.toString();
        const parts = str.split('.');
        const years = parseInt(parts[0]) || 0;
        const months = parseInt(parts[1]) || 0;
        if (years === 0 && months === 0) return '0 months';
        if (years === 0) return `${months} ${months === 1 ? 'month' : 'months'}`;
        if (months === 0) return `${years} ${years === 1 ? 'year' : 'years'}`;
        return `${years} ${years === 1 ? 'year' : 'years'} ${months} ${months === 1 ? 'month' : 'months'}`;
    };

    const handleStartDateChange = (value: string) => {
        handleChange('startDate', value);
        const startErr = validateStartDate(value);
        const endErr = formData.endDate ? validateEndDate(formData.endDate, value) : dateErrors.endDate;
        setDateErrors({ startDate: startErr, endDate: !formData.currentlyWorking ? endErr : undefined });
        if (!startErr) {
            const exp = calculateCompanyExperience(value, formData.endDate, formData.currentlyWorking);
            handleChange('totalCompanyExperience', exp);
        }
    };

    const handleEndDateChange = (value: string) => {
        handleChange('endDate', value);
        const endErr = validateEndDate(value, formData.startDate);
        setDateErrors(prev => ({ ...prev, endDate: endErr }));
        if (!endErr && !dateErrors.startDate) {
            const exp = calculateCompanyExperience(formData.startDate, value, formData.currentlyWorking);
            handleChange('totalCompanyExperience', exp);
        }
    };

    const handleCurrentlyWorkingChange = (working: boolean) => {
        handleChange('currentlyWorking', working);
        if (working) {
            handleChange('endDate', '');
            setDateErrors(prev => ({ ...prev, endDate: undefined }));
            if (formData.startDate && !validateStartDate(formData.startDate)) {
                const exp = calculateCompanyExperience(formData.startDate, null, true);
                handleChange('totalCompanyExperience', exp);
            }
        } else {
            handleChange('totalCompanyExperience', 0);
        }
    };

    // Recalculate experience on mount if dates already set
    useEffect(() => {
        if (formData.startDate) {
            const exp = calculateCompanyExperience(formData.startDate, formData.endDate, formData.currentlyWorking);
            if (exp !== formData.totalCompanyExperience) {
                setFormData(prev => ({ ...prev, totalCompanyExperience: exp }));
            }
        }
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // --- Designation autocomplete state ---
    const [designationQuery, setDesignationQuery] = useState(formData.designation || '');
    const [suggestions, setSuggestions] = useState<{ id: number; name: string }[]>([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchSuggestions = useCallback(async (q: string) => {
        if (q.trim().length < 1) {
            setSuggestions([]);
            return;
        }
        setLoadingSuggestions(true);
        try {
            const { data } = await axios.get(getApiUrl(API_ENDPOINTS.companies.jobRolesSearch), {
                params: { q },
            });
            setSuggestions(data.data || []);
        } catch {
            setSuggestions([]);
        } finally {
            setLoadingSuggestions(false);
        }
    }, []);

    const handleDesignationChange = (value: string) => {
        setDesignationQuery(value);
        handleChange('designation', value);
        setShowSuggestions(true);

        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => fetchSuggestions(value), 300);
    };

    const handleSelectSuggestion = (suggestion: { id: number; name: string }) => {
        setDesignationQuery(suggestion.name);
        handleChange('designation', suggestion.name);
        handleChange('jobRoleId', suggestion.id);
        setShowSuggestions(false);
    };

    return (
        <div>
            <h2 className="text-lg font-bold text-gray-900 mb-6">Your Role Details</h2>

            {/* Company Name (read-only) */}
            <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Company Name</label>
                <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded bg-gray-100 flex items-center justify-center">
                        <Building2 size={14} className="text-gray-500" />
                    </div>
                    <input
                        type="text"
                        value={companyName}
                        readOnly
                        className="w-full pl-12 pr-4 py-3 bg-gray-50 rounded-lg border border-gray-200 text-gray-700 font-medium text-sm cursor-not-allowed"
                    />
                </div>
            </div>

            {/* Designation */}
            <div className="mb-5" ref={wrapperRef}>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Enter your Designation
                </label>
                <div className="relative">
                    <input
                        type="text"
                        placeholder="Enter your Designation"
                        value={designationQuery}
                        onChange={(e) => handleDesignationChange(e.target.value)}
                        onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
                        autoComplete="off"
                        className="w-full px-4 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 placeholder:text-gray-400"
                    />
                    {showSuggestions && (suggestions.length > 0 || loadingSuggestions) && (
                        <ul className="absolute z-50 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                            {loadingSuggestions ? (
                                <li className="px-4 py-2 text-sm text-gray-400">Searching...</li>
                            ) : (
                                suggestions.map((s) => (
                                    <li
                                        key={s.id}
                                        onClick={() => handleSelectSuggestion(s)}
                                        className="px-4 py-2 text-sm text-gray-700 hover:bg-[#ECFDF5] hover:text-[#059669] cursor-pointer transition-colors"
                                    >
                                        {s.name}
                                    </li>
                                ))
                            )}
                        </ul>
                    )}
                    <p className="text-xs text-red-500 mt-1 font-medium">Please enter a Job Title</p>
                </div>
            </div>

            {/* Department */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Department</label>
                    <div className="relative">
                        <select
                            value={formData.department}
                            onChange={(e) => handleChange('department', e.target.value)}
                            className="w-full px-4 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 appearance-none cursor-pointer"
                        >
                            <option value="" disabled>Department</option>
                            {DEPARTMENT_OPTIONS.map(d => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                    </div>
                </div>
            </div>

            {/* Currently Working Toggle */}
            <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Are you currently working here?*</label>
                <div className="flex gap-3">
                    {([true, false] as const).map((value) => (
                        <button
                            key={String(value)}
                            type="button"
                            onClick={() => handleCurrentlyWorkingChange(value)}
                            className={`flex-1 py-3 rounded-lg border text-sm font-semibold transition-all ${formData.currentlyWorking === value
                                ? 'border-[#059669] bg-[#ECFDF5] text-[#059669]'
                                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                                }`}
                        >
                            {value ? 'Yes' : 'No'}
                        </button>
                    ))}
                </div>
            </div>

            {/* Working Period Dates */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-2">
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Start Date*</label>
                    <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input
                            type="date"
                            value={formData.startDate}
                            onChange={(e) => handleStartDateChange(e.target.value)}
                            max={today}
                            min={MIN_DATE}
                            className={`w-full pl-10 pr-4 py-3 bg-white rounded-lg border outline-none focus:ring-1 transition-all text-sm text-gray-700 ${dateErrors.startDate
                                ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                                : 'border-gray-200 focus:border-[#059669] focus:ring-[#059669]'
                                }`}
                        />
                    </div>
                    {dateErrors.startDate && (
                        <p className="text-xs text-red-500 mt-1 font-medium">{dateErrors.startDate}</p>
                    )}
                </div>
                {!formData.currentlyWorking ? (
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">End Date*</label>
                        <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                            <input
                                type="date"
                                value={formData.endDate}
                                onChange={(e) => handleEndDateChange(e.target.value)}
                                max={today}
                                min={formData.startDate || MIN_DATE}
                                className={`w-full pl-10 pr-4 py-3 bg-white rounded-lg border outline-none focus:ring-1 transition-all text-sm text-gray-700 ${dateErrors.endDate
                                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                                    : 'border-gray-200 focus:border-[#059669] focus:ring-[#059669]'
                                    }`}
                            />
                        </div>
                        {dateErrors.endDate && (
                            <p className="text-xs text-red-500 mt-1 font-medium">{dateErrors.endDate}</p>
                        )}
                    </div>
                ) : (
                    <div className="flex items-end pb-3">
                        <span className="text-sm font-medium text-gray-400 italic">Present</span>
                    </div>
                )}
            </div>

            {/* Auto-calculated Total Company Experience */}
            {formData.startDate && !dateErrors.startDate && (!dateErrors.endDate || formData.currentlyWorking) && formData.totalCompanyExperience >= 0 && (
                <div className="mb-5">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg">
                        <span className="text-xs font-semibold text-[#059669]">
                            Total Company Experience: {formatExperienceDisplay(formData.totalCompanyExperience)}
                        </span>
                    </div>
                </div>
            )}

            {/* Employer details section */}
            <h3 className="text-base font-bold text-gray-900 mt-8 mb-5">Employer details</h3>

            {/* Gender */}
            <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Gender*</label>
                <div className="relative">
                    <select
                        value={formData.gender}
                        onChange={(e) => handleChange('gender', e.target.value)}
                        className="w-full px-4 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 appearance-none cursor-pointer"
                    >
                        <option value="" disabled>Select Your Gender</option>
                        {GENDER_OPTIONS.map(g => (
                            <option key={g} value={g}>{g}</option>
                        ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                </div>
            </div>

            {/* Office Location */}
            <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Office Location*</label>
                <LocationInput
                    type="full"
                    value={formData.officeLocation}
                    onChange={(val: string) => handleChange('officeLocation', val)}
                    className="w-full pl-10 pr-4 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 placeholder:text-gray-400"
                    iconClassName="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
            </div>


            {/* Employment Type */}
            <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Employment Type*</label>
                <div className="relative">
                    <select
                        value={formData.employmentType}
                        onChange={(e) => handleChange('employmentType', e.target.value)}
                        className="w-full px-4 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 appearance-none cursor-pointer"
                    >
                        <option value="" disabled>Choose your Employment Type</option>
                        {EMPLOYMENT_TYPE_OPTIONS.map(t => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                </div>
            </div>
        </div>
    );
};

export default Step1RoleDetails;
