import React, { useState, useEffect, useRef, useCallback } from 'react';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
dayjs.extend(utc);
import { Building2, ChevronDown, Calendar } from 'lucide-react';
import axios from 'axios';
import { API_ENDPOINTS, getApiUrl } from '../../../../config/api';
import type { SalaryFormData } from './types';
import LocationInput from '../../common/LocationInput';

interface Step1Props {
    formData: SalaryFormData;
    setFormData: React.Dispatch<React.SetStateAction<SalaryFormData>>;
    companyName: string;
}



const GENDER_OPTIONS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];

const EMPLOYMENT_TYPE_OPTIONS = [
    'Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance',
];

const SalaryStep1RoleDetails: React.FC<Step1Props> = ({ formData, setFormData, companyName }) => {
    const handleChange = (field: keyof SalaryFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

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
        handleChange('designation', value); // always keep raw text in form
        handleChange('jobRoleId', null);    // clear ID when typing custom text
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

    // Calculate and update company experience when dates change
    useEffect(() => {
        if (!formData.startDate) return;
        const start = dayjs.utc(formData.startDate);
        let end;
        if (formData.employmentStatus === 'Former' && formData.endDate) {
            end = dayjs.utc(formData.endDate);
        } else {
            end = dayjs.utc();
        }
        if (!end.isValid() || !start.isValid() || end.isBefore(start)) {
            setFormData(prev => ({ ...prev, companyExperience: 0 }));
            return;
        }
        const totalMonths = end.diff(start, 'month');
        const years = Math.floor(totalMonths / 12);
        const months = totalMonths % 12;
        const companyExp = parseFloat(`${years}.${months}`);
        setFormData(prev => ({ ...prev, companyExperience: companyExp }));
    }, [formData.startDate, formData.endDate, formData.employmentStatus, setFormData]);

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
            <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Enter your Designation
                </label>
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

            {/* Current or Past Employee */}
            <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Are you a current or past employee?*</label>
                <div className="flex gap-3 mb-4">
                    {(['Current', 'Former'] as const).map((status) => (
                        <button
                            key={status}
                            type="button"
                            onClick={() => {
                                handleChange('employmentStatus', status);
                                if (status === 'Current') handleChange('endDate', '');
                            }}
                            className={`flex-1 py-3 rounded-lg border text-sm font-semibold transition-all ${formData.employmentStatus === status
                                ? 'border-[#059669] bg-[#ECFDF5] text-[#059669]'
                                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                                }`}
                        >
                            {status === 'Current' ? 'Current Employee' : 'Past Employee'}
                        </button>
                    ))}
                </div>

                {/* Dates & Experience Row - Inside Status Block */}
                <div className={`grid grid-cols-1 ${formData.employmentStatus === 'Former' ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Start Date*</label>
                        <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                            <input
                                type="date"
                                value={formData.startDate}
                                onChange={(e) => handleChange('startDate', e.target.value)}
                                max={new Date().toISOString().split('T')[0]}
                                className="w-full pl-10 pr-4 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700"
                            />
                        </div>
                    </div>

                    {formData.employmentStatus === 'Former' && (
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">End Date*</label>
                            <div className="relative">
                                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                <input
                                    type="date"
                                    value={formData.endDate}
                                    onChange={(e) => handleChange('endDate', e.target.value)}
                                    min={formData.startDate}
                                    max={new Date().toISOString().split('T')[0]}
                                    className="w-full pl-10 pr-4 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700"
                                />
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Company Experience</label>
                        <div className="w-full px-4 py-3 bg-gray-50 rounded-lg border border-gray-200 text-gray-700 font-medium text-sm h-[46px] flex items-center">
                            {formData.companyExperience && formData.companyExperience > 0
                                ? `${Math.floor(formData.companyExperience)} years ${Math.round((formData.companyExperience % 1) * 10)} months`
                                : <span className="text-gray-400">Auto-calculated</span>
                            }
                        </div>
                    </div>
                </div>
            </div>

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
                    value={formData.location}
                    onChange={(val: string) => handleChange('location', val)}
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

export default SalaryStep1RoleDetails;
