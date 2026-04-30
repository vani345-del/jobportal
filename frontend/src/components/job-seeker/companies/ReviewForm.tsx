
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Star, Building2, ChevronDown, Search, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDispatch } from 'react-redux';
import type { AppDispatch } from '../../../store';
import { submitCompanyReview } from '../../../store/slices/companiesSlice';
import axios from 'axios';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';
import LocationInput from '../common/LocationInput';

interface ReviewFormProps {
    isOpen: boolean;
    onClose: () => void;
    companyName: string;
    companyLogo: string;
    companyId: number;
    existingReview?: any;
}

const ReviewForm: React.FC<ReviewFormProps> = ({ isOpen, onClose, companyName, companyLogo, companyId, existingReview }) => {
    const dispatch = useDispatch<AppDispatch>();
    const [rating, setRating] = useState(0);
    const [hoverRating, setHoverRating] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const userId = 1;

    const [formData, setFormData] = useState({
        employmentStatus: 'current' as 'current' | 'former',
        employmentType: 'Full-Time',
        jobTitle: '',
        jobRoleId: null as number | null,
        startDate: '',
        endDate: '',
        totalCompanyExperience: 0,
        location: '',
        headline: '',
        pros: '',
        cons: '',
        recommendation: null as 'recommended' | 'neutral' | 'not_recommended' | null,
        ratings: {
            careerGrowth: 0,
            compensation: 0,
            culture: 0,
            diversity: 0
        },
        consent: false,
        isAnonymous: true
    });

    useEffect(() => {
        if (isOpen && existingReview) {
            setRating(existingReview.overall_rating || 0);
            setRoleQuery(existingReview.role || '');

            setFormData(prev => ({
                ...prev,
                employmentStatus: existingReview.employment_status === 'former' ? 'former' : 'current',
                employmentType: existingReview.employment_type === 1 ? 'Full-Time' :
                    existingReview.employment_type === 2 ? 'Part-Time' :
                        existingReview.employment_type === 3 ? 'Contract' :
                            existingReview.employment_type === 4 ? 'Internship' : 'Full-Time',
                jobTitle: existingReview.role || '',
                jobRoleId: existingReview.job_role_id || null,
                startDate: existingReview.working_period_start ? new Date(existingReview.working_period_start).toISOString().split('T')[0] : '',
                endDate: existingReview.working_period_end ? new Date(existingReview.working_period_end).toISOString().split('T')[0] : '',
                totalCompanyExperience: existingReview.total_company_experience || 0,
                location: existingReview.work_location || '',
                headline: existingReview.review_title || '',
                pros: existingReview.pros || '',
                cons: existingReview.cons || '',
                recommendation: existingReview.recommend_company === 1 ? 'recommended' : existingReview.recommend_company === 2 ? 'neutral' : 'not_recommended',
                ratings: {
                    careerGrowth: existingReview.rating_career_growth || 0,
                    compensation: existingReview.rating_compensation_benefits || 0,
                    culture: existingReview.rating_culture || 0,
                    diversity: existingReview.diversity_inclusion || 0
                },
                consent: existingReview.is_consent == 1 || existingReview.is_consent === true,
                isAnonymous: existingReview.is_anonymous ?? true
            }));
        } else if (isOpen) {
            // Reset state if no existing review or opening anew
            setRating(0);
            setRoleQuery('');
            setFormData({
                employmentStatus: 'current',
                employmentType: 'Full-Time',
                jobTitle: '',
                jobRoleId: null,
                startDate: '',
                endDate: '',
                totalCompanyExperience: 0,
                location: '',
                headline: '',
                pros: '',
                cons: '',
                recommendation: null,
                ratings: { careerGrowth: 0, compensation: 0, culture: 0, diversity: 0 },
                consent: false,
                isAnonymous: true
            });
        }
    }, [isOpen, existingReview]);

    // --- Job Role Autocomplete ---
    const [roleQuery, setRoleQuery] = useState('');
    const [roleSuggestions, setRoleSuggestions] = useState<{ id: number; name: string }[]>([]);
    const [showRoleSuggestions, setShowRoleSuggestions] = useState(false);
    const [loadingRoles, setLoadingRoles] = useState(false);
    const roleDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const roleWrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (roleWrapperRef.current && !roleWrapperRef.current.contains(e.target as Node)) {
                setShowRoleSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchRoleSuggestions = useCallback(async (q: string) => {
        if (q.trim().length < 1) {
            setRoleSuggestions([]);
            return;
        }
        setLoadingRoles(true);
        try {
            const { data } = await axios.get(getApiUrl(API_ENDPOINTS.companies.jobRolesSearch), { params: { q } });
            setRoleSuggestions(data.data || []);
        } catch {
            setRoleSuggestions([]);
        } finally {
            setLoadingRoles(false);
        }
    }, []);

    const handleRoleInputChange = (value: string) => {
        setRoleQuery(value);
        setFormData(prev => ({ ...prev, jobTitle: value, jobRoleId: null }));
        setShowRoleSuggestions(true);
        if (roleDebounceRef.current) clearTimeout(roleDebounceRef.current);
        roleDebounceRef.current = setTimeout(() => fetchRoleSuggestions(value), 300);
    };

    const handleSelectRole = (suggestion: { id: number; name: string }) => {
        setRoleQuery(suggestion.name);
        setFormData(prev => ({ ...prev, jobTitle: suggestion.name, jobRoleId: suggestion.id }));
        setShowRoleSuggestions(false);
    };

    // --- Date / Experience logic ---
    const today = new Date().toISOString().split('T')[0];
    const MIN_DATE = '1950-01-01';

    const isValidDateString = (dateStr: string): boolean => {
        if (!dateStr) return false;
        const d = new Date(dateStr);
        return !isNaN(d.getTime()) && dateStr.match(/^\d{4}-\d{2}-\d{2}$/) !== null;
    };

    const calculateCompanyExperience = useCallback((startDate: string, endDate: string | null, isCurrent: boolean): number => {
        if (!startDate || !isValidDateString(startDate)) return 0;
        const start = new Date(startDate);
        let end: Date;
        if (isCurrent) {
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
        return parseFloat(`${years}.${months} `);
    }, []);



    const handleStartDateChange = (value: string) => {
        setFormData(prev => {
            const updated = { ...prev, startDate: value };
            const exp = calculateCompanyExperience(value, prev.endDate, prev.employmentStatus === 'current');
            updated.totalCompanyExperience = exp;
            return updated;
        });
    };

    const handleEndDateChange = (value: string) => {
        setFormData(prev => {
            const updated = { ...prev, endDate: value };
            const exp = calculateCompanyExperience(prev.startDate, value, false);
            updated.totalCompanyExperience = exp;
            return updated;
        });
    };

    const handleEmploymentStatusChange = (status: 'current' | 'former') => {
        setFormData(prev => {
            const updated = { ...prev, employmentStatus: status };
            if (status === 'current') {
                updated.endDate = '';
                const exp = calculateCompanyExperience(prev.startDate, null, true);
                updated.totalCompanyExperience = exp;
            } else {
                updated.totalCompanyExperience = 0;
            }
            return updated;
        });
    };

    if (!isOpen) return null;

    const handleSubmit = async () => {
        if (!formData.headline || !formData.pros || !formData.cons || rating === 0 || !formData.jobRoleId) {
            alert('Please fill in all required fields, select a job role from the dropdown, and give a star rating.');
            return;
        }

        setIsSubmitting(true);

        const reviewPayload = {
            company_id: companyId,
            user_id: userId,
            overall_rating: rating,
            employment_status: formData.employmentStatus,
            employment_type: formData.employmentType,
            role: formData.jobTitle,
            job_role_id: formData.jobRoleId,
            working_period_start: formData.startDate ? new Date(formData.startDate).toISOString() : null,
            working_period_end: formData.employmentStatus === 'former' && formData.endDate ? new Date(formData.endDate).toISOString() : null,
            total_company_experience: formData.totalCompanyExperience || null,
            work_location: formData.location,
            review_title: formData.headline,
            pros: formData.pros,
            cons: formData.cons,
            rating_career_growth: formData.ratings.careerGrowth,
            rating_compensation_benefits: formData.ratings.compensation,
            rating_culture: formData.ratings.culture,
            diversity_inclusion: formData.ratings.diversity,
            recommend_company: formData.recommendation === 'recommended' ? 1 : formData.recommendation === 'neutral' ? 2 : 0,
            is_consent: formData.consent,
            is_anonymous: formData.isAnonymous
        };

        try {
            await dispatch(submitCompanyReview({ companyId, reviewData: reviewPayload })).unwrap();
            onClose();
        } catch (error) {
            console.error('Failed to submit review:', error);
            alert('Failed to submit review. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const renderStars = (currentRating: number, setCategoryRating: (r: number) => void) => (
        <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
                <button
                    key={star}
                    type="button"
                    onClick={() => setCategoryRating(star)}
                    className="focus:outline-none"
                >
                    <Star
                        size={20}
                        className={`${star <= currentRating
                            ? 'text-gray-900 fill-gray-900'
                            : 'text-gray-300'
                            } transition-colors`}
                        strokeWidth={1.5}
                    />
                </button>
            ))}
        </div>
    );

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[9999] flex items-start justify-center bg-black/50 backdrop-blur-sm overflow-y-auto"
            >
                {/* Backdrop click to close */}
                <div className="absolute inset-0" onClick={onClose} />

                <div className="relative bg-panda-form w-full max-w-3xl rounded-none sm:rounded-3xl shadow-2xl flex flex-col my-0 sm:my-6 mx-0 sm:mx-4 min-h-screen sm:min-h-0">

                    {/* Header — sticky so back button always visible */}
                    <div className="p-4 sm:p-6 pb-2 border-b border-gray-100 sticky top-0 bg-panda-form z-10 rounded-t-none sm:rounded-t-3xl">
                        <button onClick={onClose} className="text-gray-400 text-sm flex items-center gap-1 hover:text-gray-600 font-medium transition-colors">
                            &lt; Back to {companyName}
                        </button>
                    </div>

                    {/* Scrollable Content */}
                    <div className="px-4 sm:px-8 pb-8 space-y-8 overflow-y-auto flex-1">

                        <div>
                            <h1 className="text-3xl font-bold text-gray-900 mb-6">Employee Reviews</h1>

                            <div className="flex items-center gap-2 mb-4">
                                <Building2 size={24} className="text-gray-400" />
                                <h3 className="text-lg font-bold text-gray-700">Company Review</h3>
                            </div>

                            {/* Company Name Readonly */}
                            <div className="mb-8">
                                <label className="block text-sm font-bold text-gray-700 mb-2">Company Name</label>
                                <div className="flex items-center gap-3 px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-500 shadow-sm">
                                    <div className="w-6 h-6 rounded-full overflow-hidden border border-gray-100 flex items-center justify-center bg-white p-0.5">
                                        <img src={companyLogo} alt={companyName} className="w-full h-full object-contain" />
                                    </div>
                                    <span className="font-medium text-gray-900">{companyName}</span>
                                </div>
                            </div>

                            {/* Overall Review */}
                            <div className="mb-8">
                                <label className="block text-sm font-bold text-gray-900 mb-2">Overall Review*</label>
                                <div className="flex gap-2">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            onMouseEnter={() => setHoverRating(star)}
                                            onMouseLeave={() => setHoverRating(0)}
                                            onClick={() => setRating(star)}
                                            className="focus:outline-none transition-transform hover:scale-110"
                                        >
                                            <Star
                                                size={32}
                                                className={`${star <= (hoverRating || rating)
                                                    ? 'text-yellow-400 fill-yellow-400'
                                                    : 'text-gray-200'
                                                    } `}
                                                strokeWidth={1.5}
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Employment Status */}
                            <div className="mb-8">
                                <h3 className="text-lg font-bold text-gray-900 mb-3">Your Employment Status</h3>
                                <label className="block text-sm font-medium text-gray-500 mb-4">Are you a current or former employee?*</label>
                                <div className="flex gap-8">
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${formData.employmentStatus === 'current' ? 'border-[#059669]' : 'border-gray-300 group-hover:border-gray-400'} `}>
                                            {formData.employmentStatus === 'current' && <div className="w-2.5 h-2.5 bg-[#059669] rounded-full" />}
                                        </div>
                                        <input
                                            type="radio"
                                            name="status"
                                            checked={formData.employmentStatus === 'current'}
                                            onChange={() => handleEmploymentStatusChange('current')}
                                            className="hidden"
                                        />
                                        <span className={`font-medium transition-colors ${formData.employmentStatus === 'current' ? 'text-gray-900' : 'text-gray-500'} `}>Current Employee</span>
                                    </label>
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${formData.employmentStatus === 'former' ? 'border-[#059669]' : 'border-gray-300 group-hover:border-gray-400'} `}>
                                            {formData.employmentStatus === 'former' && <div className="w-2.5 h-2.5 bg-[#059669] rounded-full" />}
                                        </div>
                                        <input
                                            type="radio"
                                            name="status"
                                            checked={formData.employmentStatus === 'former'}
                                            onChange={() => handleEmploymentStatusChange('former')}
                                            className="hidden"
                                        />
                                        <span className={`font-medium transition-colors ${formData.employmentStatus === 'former' ? 'text-gray-900' : 'text-gray-500'} `}>Former Employee</span>
                                    </label>
                                </div>
                            </div>

                            {/* Row: Start Date + End Date (or just Start if current) */}
                            <div className={`grid grid-cols-1 ${formData.employmentStatus === 'former' ? 'md:grid-cols-2' : 'md:grid-cols-1'} gap-6 mb-6`}>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Start Date*</label>
                                    <div className="relative">
                                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                                        <input
                                            type="date"
                                            min={MIN_DATE}
                                            max={today}
                                            className="w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium text-gray-700"
                                            value={formData.startDate}
                                            onChange={e => handleStartDateChange(e.target.value)}
                                        />
                                    </div>
                                </div>
                                {formData.employmentStatus === 'former' && (
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">End Date*</label>
                                        <div className="relative">
                                            <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                                            <input
                                                type="date"
                                                min={formData.startDate || MIN_DATE}
                                                max={today}
                                                className="w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium text-gray-700"
                                                value={formData.endDate}
                                                onChange={e => handleEndDateChange(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Row: Employment Type + Job Title (autocomplete) */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Employment Type*</label>
                                    <div className="relative group">
                                        <select
                                            className="w-full px-4 py-3 bg-white rounded-xl border border-gray-200 outline-none text-gray-700 appearance-none cursor-pointer focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium"
                                            value={formData.employmentType}
                                            onChange={e => setFormData({ ...formData, employmentType: e.target.value })}
                                        >
                                            <option>Full-Time</option>
                                            <option>Part-Time</option>
                                            <option>Contract</option>
                                            <option>Internship</option>
                                        </select>
                                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none group-hover:text-gray-600 transition-colors" size={16} />
                                    </div>
                                </div>
                                <div ref={roleWrapperRef} className="relative">
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Job Title*</label>
                                    <div className="relative">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                        <input
                                            type="text"
                                            placeholder="Search role, e.g. Software Developer"
                                            className="w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all placeholder-gray-400 font-medium"
                                            value={roleQuery}
                                            onChange={e => handleRoleInputChange(e.target.value)}
                                            onFocus={() => roleQuery.length > 0 && setShowRoleSuggestions(true)}
                                        />
                                    </div>
                                    {formData.jobRoleId && (
                                        <p className="text-[10px] text-green-600 mt-1 ml-1 font-medium">✓ Role selected</p>
                                    )}
                                    {showRoleSuggestions && (
                                        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                                            {loadingRoles && (
                                                <div className="px-4 py-3 text-sm text-gray-400">Searching...</div>
                                            )}
                                            {!loadingRoles && roleSuggestions.length === 0 && roleQuery.length > 0 && (
                                                <div className="px-4 py-3 text-sm text-gray-400">No roles found</div>
                                            )}
                                            {roleSuggestions.map(s => (
                                                <button
                                                    key={s.id}
                                                    type="button"
                                                    className="w-full text-left px-4 py-2.5 hover:bg-green-50 text-sm font-medium text-gray-700 hover:text-[#059669] transition-colors"
                                                    onClick={() => handleSelectRole(s)}
                                                >
                                                    {s.name}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>



                            {/* Work Location */}
                            <div className="mb-10">
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Work Location*</label>
                                <LocationInput
                                    value={formData.location}
                                    onChange={val => setFormData({ ...formData, location: val })}
                                />

                            </div>

                            {/* Your Experience */}
                            <div className="mb-10 section-separator border-t border-gray-100 pt-8">
                                <h3 className="text-xl font-bold text-gray-900 mb-6">Your Experience</h3>

                                <div className="mb-6">
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Headline Summary*</label>
                                    <input
                                        type="text"
                                        placeholder="Eg: collaborative Team & strong relationship"
                                        className="w-full px-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all placeholder-gray-400 font-medium"
                                        value={formData.headline}
                                        onChange={e => setFormData({ ...formData, headline: e.target.value })}
                                    />
                                    <p className="text-[10px] text-gray-400 mt-1.5 ml-1">Min 120 Characters</p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">What Went Well (Pros)*</label>
                                        <textarea
                                            rows={5}
                                            placeholder="What did you like work about here?"
                                            className="w-full px-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all resize-none placeholder-gray-400 font-medium leading-relaxed"
                                            value={formData.pros}
                                            onChange={e => setFormData({ ...formData, pros: e.target.value })}
                                        />
                                        <p className="text-[10px] text-red-400 mt-1.5 ml-1 font-medium">minimum 5 characters only</p>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">What Could Improve (Cons)*</label>
                                        <textarea
                                            rows={5}
                                            placeholder="What Could Be Improved?"
                                            className="w-full px-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all resize-none placeholder-gray-400 font-medium leading-relaxed"
                                            value={formData.cons}
                                            onChange={e => setFormData({ ...formData, cons: e.target.value })}
                                        />
                                        <p className="text-[10px] text-red-400 mt-1.5 ml-1 font-medium">minimum 5 characters only</p>
                                    </div>
                                </div>
                            </div>

                            {/* Ratings Breakdown */}
                            <div className="mb-10 section-separator border-t border-gray-100 pt-8">
                                <h3 className="text-xl font-bold text-gray-900 mb-6">Ratings Breakdown (Optional)</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-8">
                                    <div className="space-y-3">
                                        <p className="text-sm font-bold text-gray-900">Career growth</p>
                                        {renderStars(formData.ratings.careerGrowth, (r) => setFormData({ ...formData, ratings: { ...formData.ratings, careerGrowth: r } }))}
                                    </div>
                                    <div className="space-y-3">
                                        <p className="text-sm font-bold text-gray-900">Compensation & Benefits</p>
                                        {renderStars(formData.ratings.compensation, (r) => setFormData({ ...formData, ratings: { ...formData.ratings, compensation: r } }))}
                                    </div>
                                    <div className="space-y-3">
                                        <p className="text-sm font-bold text-gray-900">Company Culture</p>
                                        {renderStars(formData.ratings.culture, (r) => setFormData({ ...formData, ratings: { ...formData.ratings, culture: r } }))}
                                    </div>
                                    <div className="space-y-3">
                                        <p className="text-sm font-bold text-gray-900">Diversity & Inclusion</p>
                                        {renderStars(formData.ratings.diversity, (r) => setFormData({ ...formData, ratings: { ...formData.ratings, diversity: r } }))}
                                    </div>
                                </div>
                            </div>

                            {/* Recommendation */}
                            <div className="mb-10 section-separator border-t border-gray-100 pt-8">
                                <label className="block text-base font-bold text-gray-900 mb-4">Recommended for People Company work</label>
                                <div className="flex flex-wrap gap-8">
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${formData.recommendation === 'recommended' ? 'border-[#059669]' : 'border-gray-300 group-hover:border-gray-400'} `}>
                                            {formData.recommendation === 'recommended' && <div className="w-2.5 h-2.5 bg-[#059669] rounded-full" />}
                                        </div>
                                        <input
                                            type="radio"
                                            name="recommendation"
                                            checked={formData.recommendation === 'recommended'}
                                            onChange={() => setFormData({ ...formData, recommendation: 'recommended' })}
                                            className="hidden"
                                        />
                                        <span className={`font-medium transition-colors ${formData.recommendation === 'recommended' ? 'text-gray-900' : 'text-gray-500'} `}>Recommended</span>
                                    </label>
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${formData.recommendation === 'neutral' ? 'border-[#059669]' : 'border-gray-300 group-hover:border-gray-400'} `}>
                                            {formData.recommendation === 'neutral' && <div className="w-2.5 h-2.5 bg-[#059669] rounded-full" />}
                                        </div>
                                        <input
                                            type="radio"
                                            name="recommendation"
                                            checked={formData.recommendation === 'neutral'}
                                            onChange={() => setFormData({ ...formData, recommendation: 'neutral' })}
                                            className="hidden"
                                        />
                                        <span className={`font-medium transition-colors ${formData.recommendation === 'neutral' ? 'text-gray-900' : 'text-gray-500'} `}>Neutral</span>
                                    </label>
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${formData.recommendation === 'not_recommended' ? 'border-[#059669]' : 'border-gray-300 group-hover:border-gray-400'} `}>
                                            {formData.recommendation === 'not_recommended' && <div className="w-2.5 h-2.5 bg-[#059669] rounded-full" />}
                                        </div>
                                        <input
                                            type="radio"
                                            name="recommendation"
                                            checked={formData.recommendation === 'not_recommended'}
                                            onChange={() => setFormData({ ...formData, recommendation: 'not_recommended' })}
                                            className="hidden"
                                        />
                                        <span className={`font-medium transition-colors ${formData.recommendation === 'not_recommended' ? 'text-gray-900' : 'text-gray-500'} `}>Not Recommended</span>
                                    </label>
                                </div>
                            </div>

                            {/* Anonymous Toggle */}
                            <div className="mb-6 pt-2">
                                <h3 className="text-base font-bold text-gray-900 mb-4">Privacy</h3>
                                <div
                                    onClick={() => setFormData(prev => ({ ...prev, isAnonymous: !prev.isAnonymous }))}
                                    className={`flex items-center gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${formData.isAnonymous
                                        ? 'bg-green-50 border-[#059669]/30'
                                        : 'bg-white border-gray-200 hover:border-gray-300'
                                        }`}
                                >
                                    <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${formData.isAnonymous ? 'bg-[#059669] text-white' : 'bg-gray-100 text-gray-400'
                                        }`}>
                                        {formData.isAnonymous ? '🙈' : '👁️'}
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-bold text-gray-900 text-sm">
                                            {formData.isAnonymous ? 'Anonymous Review' : 'Public Review'}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            {formData.isAnonymous
                                                ? 'Your name and identity will be hidden'
                                                : 'Your name and role will be visible to others'}
                                        </p>
                                    </div>
                                    <div className={`w-12 h-6 rounded-full relative transition-colors ${formData.isAnonymous ? 'bg-[#059669]' : 'bg-gray-300'
                                        }`}>
                                        <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${formData.isAnonymous ? 'left-7' : 'left-1'
                                            }`} />
                                    </div>
                                </div>
                            </div>

                            {/* Consent */}
                            <div className="mb-0 pt-2">
                                <h3 className="text-base font-bold text-gray-900 mb-4">Consent & Submit</h3>
                                <label className="flex items-start gap-4 cursor-pointer group">
                                    <input
                                        type="checkbox"
                                        checked={formData.consent}
                                        onChange={e => setFormData({ ...formData, consent: e.target.checked })}
                                        className="mt-1 w-5 h-5 text-[#059669] border-gray-300 rounded focus:ring-[#059669] cursor-pointer"
                                    />
                                    <span className="text-sm text-gray-500 leading-relaxed font-medium">
                                        I confirm this is my honest and accurate experience. And this review can neither be edited or Deleted.
                                    </span>
                                </label>
                            </div>

                            {/* Footer */}
                            <div className="flex justify-end gap-4 pt-8 sticky bottom-0 bg-panda-form/95 backdrop-blur-sm pb-2 z-10">
                                <button
                                    onClick={onClose}
                                    className="px-8 py-3 rounded-lg bg-gray-200 text-gray-500 font-bold hover:bg-gray-300 transition-colors text-sm"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSubmit}
                                    disabled={!formData.consent || !formData.jobRoleId || isSubmitting}
                                    className={`px-8 py-3 rounded-lg font-bold transition-all text-sm shadow-lg ${formData.consent && formData.jobRoleId && !isSubmitting
                                        ? 'bg-[#059669] text-white hover:bg-[#047857] shadow-green-100'
                                        : 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none'
                                        } `}
                                >
                                    {isSubmitting ? 'Submitting...' : 'Submit'}
                                </button>
                            </div>

                        </div>
                    </div>
                </div>
            </motion.div>
        </AnimatePresence>
    );
};

export default ReviewForm;
