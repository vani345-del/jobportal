import { useState, useEffect, useRef } from 'react';
import { Search, Plus, Calendar, GraduationCap, User, X, BookOpen, Edit2 } from 'lucide-react';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';
import SearchableSelect from '../../common/SearchableSelect';
import LocationInput from '../common/LocationInput';
import FullAddressInput from '../common/FullAddressInput';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch } from 'react-redux';
import type { AppDispatch } from '../../../store';
import { updateUserProfile, fetchUserProfile } from '../../../store/slices/profile/userSlice';
import { createExperience } from '../../../store/slices/profile/experienceSlice';
import { createEducation } from '../../../store/slices/profile/educationSlice';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';
import { useToast } from '../../../context/ToastContext';
import api from '../../../config/axios';
import { SuggestMasterDataModal } from '../../common/SuggestMasterDataModal';

type SectionType = 'profile' | 'about' | 'experience' | 'education' | 'projects' | 'certifications' | 'publications' | string;

interface ProfileFormProps {
    type: SectionType;
    initialData?: any;
    onClose: (shouldRefresh?: boolean) => void;
    isEditMode?: boolean;
}

export default function ProfileForm({ type, initialData, onClose, isEditMode = false }: ProfileFormProps) {
    // Normalize camelCase profile keys to snake_case so form fields work correctly
    const normalizeInitialData = (data: any): Record<string, any> => {
        if (!data) return {};

        const toDateInput = (value: any): string => {
            if (!value) return '';
            if (value instanceof Date && !isNaN(value.getTime())) {
                return value.toISOString().slice(0, 10);
            }

            const text = String(value);
            if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;

            const parsed = new Date(text);
            if (!Number.isNaN(parsed.getTime())) {
                return parsed.toISOString().slice(0, 10);
            }

            return '';
        };

        // Filter out PDF URLs from credential_url field
        let credentialUrl = data.credential_url ?? '';
        if (credentialUrl && (credentialUrl.includes('.pdf') || credentialUrl.includes('/certifications/certification-'))) {
            credentialUrl = ''; // Clear PDF URLs from credential_url
        }

        // Filter out PDF URLs from project_url field  
        let projectUrl = data.project_url ?? data.projectUrl ?? '';
        if (projectUrl && (projectUrl.includes('.pdf') || projectUrl.includes('/projects/project-'))) {
            projectUrl = ''; // Clear PDF URLs from project_url
        }

        return {
            ...data,
            first_name: data.first_name ?? data.firstName ?? '',
            last_name: data.last_name ?? data.lastName ?? '',
            preferred_name: data.preferred_name ?? data.preferredName ?? '',
            pronoun: data.pronoun ?? '',
            current_position: data.current_position ?? data.currentPosition ?? '',
            current_company: data.current_company ?? data.currentCompany ?? '',
            current_company_start_date: toDateInput(data.current_company_start_date ?? data.currentCompanyStartDate),
            website_url: data.website_url ?? data.websiteUrl ?? '',
            website_label: data.website_label ?? data.websiteLabel ?? '',
            github_url: data.github_url ?? data.githubUrl ?? '',
            linkedin_url: data.linkedin_url ?? data.linkedinUrl ?? '',
            currently_active_on: data.currently_active_on ?? data.currentlyActiveOn ?? '',
            phone_number: data.phone_number ?? data.phoneNumber ?? '',
            city: data.city ?? '',
            state: data.state ?? '',
            country: data.country ?? '',
            university: data.university ?? '',
            industry: data.industry ?? '',
            degree: data.degree ?? '',
            field_of_study: data.field_of_study ?? data.fieldOfStudy ?? '',
            about: data.about ?? '',
            // experience/education/project fields
            title: data.title ?? data.role ?? data.job_role?.name ?? '',
            job_role_id: data.job_role_id ?? data.job_role?.id ?? null,
            current_position_valid: true,
            company_name: data.company_name ?? data.companyName ?? data.company ?? '',
            school_name: data.school_name ?? data.schoolName ?? '',
            start_date: toDateInput(data.start_date ?? data.startDate),
            end_date: toDateInput(data.end_date ?? data.endDate),
            credential_url: credentialUrl, // Use filtered credential_url
            project_url: projectUrl, // Use filtered project_url
            projectUrl: projectUrl, // Also set camelCase version
        };
    };
    const [formData, setFormData] = useState<Record<string, any>>(() => normalizeInitialData(initialData));
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
    const [isMediaUploading, setIsMediaUploading] = useState(false);
    const mediaInputRef = useRef<HTMLInputElement>(null);
    const [allowJobRoleSuggestions, setAllowJobRoleSuggestions] = useState(false);
    const [allowDegreeSuggestions, setAllowDegreeSuggestions] = useState(false);
    const [allowFieldOfStudySuggestions, setAllowFieldOfStudySuggestions] = useState(false);
    const [allowSkillSuggestions, setAllowSkillSuggestions] = useState(false);

    // Suggestion modal state
    const [showSuggestionModal, setShowSuggestionModal] = useState(false);
    const [suggestionValue, setSuggestionValue] = useState('');
    const [suggestionContext, setSuggestionContext] = useState<'experience_role' | 'current_position' | 'degree' | 'field_of_study' | 'skills' | null>(null);

    useEffect(() => {
        const fetchConfig = async () => {
            try {
                const res = await api.get('/user/master/job-roles/config');
                setAllowJobRoleSuggestions(res.data?.data?.allowUserSuggestions ?? false);
            } catch (error) {
                console.error('Failed to fetch job role suggestions config:', error);
            }
            try {
                const res = await api.get('/user/master/degrees/config');
                setAllowDegreeSuggestions(res.data?.data?.allowUserSuggestions ?? false);
            } catch (error) {
                console.error('Failed to fetch degree suggestions config:', error);
            }
            try {
                const res = await api.get('/user/master/fields-of-study/config');
                setAllowFieldOfStudySuggestions(res.data?.data?.allowUserSuggestions ?? false);
            } catch (error) {
                console.error('Failed to fetch field of study suggestions config:', error);
            }
            try {
                const res = await api.get('/user/master/skills/config');
                setAllowSkillSuggestions(res.data?.data?.allowUserSuggestions ?? false);
            } catch (error) {
                console.error('Failed to fetch skills suggestions config:', error);
            }
        };
        fetchConfig();
    }, []);
    const [skillSearch, setSkillSearch] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [selectedSkills, setSelectedSkills] = useState<any[]>([]);
    const [showResults, setShowResults] = useState(false);
    const [expSelectedSkills, setExpSelectedSkills] = useState<any[]>(initialData?.skills || []);
    const [masterDegrees, setMasterDegrees] = useState<any[]>([]);
    const [masterFieldsOfStudy, setMasterFieldsOfStudy] = useState<any[]>([]);
    const [masterIndustries, setMasterIndustries] = useState<any[]>([]);
    const [workAuthorizationTypes, setWorkAuthorizationTypes] = useState<any[]>([]);
    const [isLoadingAuthTypes, setIsLoadingAuthTypes] = useState(false);
    const [selectedWaTypeIds, setSelectedWaTypeIds] = useState<number[]>([]);
    const searchRef = useRef<HTMLDivElement>(null);

    // Autocomplete for current_position (job roles from md.job_roles)
    const [positionSearch, setPositionSearch] = useState('');
    const [positionResults, setPositionResults] = useState<{ id: number; name: string }[]>([]);
    const [showPositionResults, setShowPositionResults] = useState(false);
    const [isPositionLoading, setIsPositionLoading] = useState(false);
    const positionRef = useRef<HTMLDivElement>(null);

    // Autocomplete for current_company (company names from api.companies)
    const [companySearch, setCompanySearch] = useState('');
    const [companyResults, setCompanyResults] = useState<{ id: number; company_name: string; logo_url?: string }[]>([]);
    const [showCompanyResults, setShowCompanyResults] = useState(false);
    const companyRef = useRef<HTMLDivElement>(null);
    const currentCompanyStartDateInputRef = useRef<HTMLInputElement>(null);

    // Autocomplete for degree
    const [degreeSearch, setDegreeSearch] = useState('');
    const [degreeResults, setDegreeResults] = useState<any[]>([]);
    const [showDegreeResults, setShowDegreeResults] = useState(false);
    const [isDegreeLoading, setIsDegreeLoading] = useState(false);
    const degreeRef = useRef<HTMLDivElement>(null);

    // Autocomplete for field of study
    const [fieldOfStudySearch, setFieldOfStudySearch] = useState('');
    const [fieldOfStudyResults, setFieldOfStudyResults] = useState<any[]>([]);
    const [showFieldOfStudyResults, setShowFieldOfStudyResults] = useState(false);
    const [isFieldOfStudyLoading, setIsFieldOfStudyLoading] = useState(false);
    const fieldOfStudyRef = useRef<HTMLDivElement>(null);

    // Autocomplete for experience role
    const [expRoleSearch, setExpRoleSearch] = useState('');
    const [expRoleResults, setExpRoleResults] = useState<{ id: number; name: string }[]>([]);
    const [showExpRoleResults, setShowExpRoleResults] = useState(false);
    const [isExpRoleLoading, setIsExpRoleLoading] = useState(false);
    const expRoleRef = useRef<HTMLDivElement>(null);

    // Autocomplete for experience company
    const [expCompanySearch, setExpCompanySearch] = useState('');
    const [expCompanyResults, setExpCompanyResults] = useState<{ id: number; company_name: string; logo_url?: string }[]>([]);
    const [showExpCompanyResults, setShowExpCompanyResults] = useState(false);
    const expCompanyRef = useRef<HTMLDivElement>(null);
    const experienceStartDateInputRef = useRef<HTMLInputElement>(null);
    const experienceEndDateInputRef = useRef<HTMLInputElement>(null);
    const educationStartDateInputRef = useRef<HTMLInputElement>(null);
    const educationEndDateInputRef = useRef<HTMLInputElement>(null);

    const { getToken } = useAuth();

    const dispatch = useDispatch<AppDispatch>();
    const { showToast } = useToast();
    const currentYear = new Date().getFullYear();

    const clampNumber = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

    const onlyDigits = (value: string, maxLen: number) => value.replace(/\D/g, '').slice(0, maxLen);

    const normalizeYearsExperience = (value: string | number | null | undefined): string => {
        if (value === null || value === undefined || value === '') return '';
        const str = String(value).split('.')[0];
        const digits = onlyDigits(str, 2);
        if (!digits) return '';
        return digits;
    };

    const normalizeLastUsedYear = (value: string | number | null | undefined): string => {
        if (value === null || value === undefined || value === '') return '';
        const str = String(value).split('.')[0];
        const digits = onlyDigits(str, 4);
        if (!digits) return '';
        const normalized = clampNumber(Number(digits), 1900, currentYear);
        return String(normalized);
    };

    const openCurrentCompanyStartDatePicker = () => {
        const input = currentCompanyStartDateInputRef.current;
        if (!input) return;

        input.focus();
        const dateInput = input as HTMLInputElement & { showPicker?: () => void };
        if (typeof dateInput.showPicker === 'function') {
            dateInput.showPicker();
        } else {
            input.click();
        }
    };

    const openDatePicker = (input: HTMLInputElement | null) => {
        if (!input || input.disabled) return;

        input.focus();
        const dateInput = input as HTMLInputElement & { showPicker?: () => void };
        if (typeof dateInput.showPicker === 'function') {
            dateInput.showPicker();
        } else {
            input.click();
        }
    };

    const openExperienceStartDatePicker = () => {
        openDatePicker(experienceStartDateInputRef.current);
    };

    const openExperienceEndDatePicker = () => {
        openDatePicker(experienceEndDateInputRef.current);
    };

    const openEducationStartDatePicker = () => {
        openDatePicker(educationStartDateInputRef.current);
    };

    const openEducationEndDatePicker = () => {
        openDatePicker(educationEndDateInputRef.current);
    };

    useEffect(() => {
        if (type === 'about') {
            const initialSkills = (initialData?.profile_skills || initialData?.skills || []).map((ps: any) => ({
                id: ps.skill?.id || ps.id,
                name: ps.skill?.name || ps.name,
                proficiency: ps.proficiency || 1,
                yearsExperience: normalizeYearsExperience(ps.years_experience ?? ps.yearsExperience ?? 0),
                lastUsedYear: normalizeLastUsedYear(ps.last_used_year ?? ps.lastUsedYear ?? currentYear)
            }));
            setSelectedSkills(initialSkills);
        } else if (type === 'experience' || type === 'projects') {
            setExpSelectedSkills(initialData?.skills || []);
            // Populate role search field when editing experience
            if (type === 'education') {
                if (initialData?.degree) setDegreeSearch(initialData.degree);
                if (initialData?.field_of_study) setFieldOfStudySearch(initialData.field_of_study);
            }
            if (type === 'experience') {
                const roleName = initialData?.job_role?.name || initialData?.title || initialData?.role || '';
                if (roleName) {
                    setExpRoleSearch(roleName);
                    // Also update formData.title to sync with the input field
                    setFormData(prev => ({ ...prev, title: roleName }));
                }
                // Populate company search field when editing experience
                if (initialData?.company_name) {
                    setExpCompanySearch(initialData.company_name);
                }
            }
        } else if (type === 'work-authorization') {
            const existingTypeId = Number(initialData?.wa_type_id);
            if (Number.isFinite(existingTypeId) && existingTypeId > 0) {
                setSelectedWaTypeIds([existingTypeId]);
                // Also set in formData for radio button
                setFormData(prev => ({
                    ...prev,
                    wa_type_id: existingTypeId,
                    custom_type_name: initialData?.custom_type_name || ''
                }));
            } else {
                setSelectedWaTypeIds([]);
            }
        }

        const fetchDegrees = async () => {
            try {
                const token = await getToken();

                // Set loading state for work authorization types
                if (type === 'work-authorization') {
                    setIsLoadingAuthTypes(true);
                }

                const [degreesRes, fieldsRes, industriesRes, workAuthRes] = await Promise.all([
                    fetch(getApiUrl(API_ENDPOINTS.profile.masterDegrees), {
                        headers: { 'Authorization': `Bearer ${token}` }
                    }),
                    fetch(getApiUrl(API_ENDPOINTS.profile.masterFieldsOfStudy), {
                        headers: { 'Authorization': `Bearer ${token}` }
                    }),
                    fetch(getApiUrl(API_ENDPOINTS.profile.masterIndustries), {
                        headers: { 'Authorization': `Bearer ${token}` }
                    }),
                    fetch(`${getApiUrl(API_ENDPOINTS.profile.base)}/work-authorizations/types`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    })
                ]);

                if (degreesRes.ok) {
                    const data = await degreesRes.json();
                    setMasterDegrees(data);
                }
                if (fieldsRes.ok) {
                    const data = await fieldsRes.json();
                    setMasterFieldsOfStudy(data);
                }
                if (industriesRes.ok) {
                    const data = await industriesRes.json();
                    setMasterIndustries(data);
                }
                if (workAuthRes.ok) {
                    const data = await workAuthRes.json();
                    setWorkAuthorizationTypes(Array.isArray(data) ? data : []);
                }
            } catch (error) {
                console.error('Error fetching master data:', error);
            } finally {
                // Clear loading state
                if (type === 'work-authorization') {
                    setIsLoadingAuthTypes(false);
                }
            }
        };
        fetchDegrees();
    }, [initialData, type]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    useEffect(() => {
        const searchSkills = async () => {
            if (!showResults && skillSearch.length < 2) {
                setSearchResults([]);
                return;
            }
            try {
                const token = await getToken();
                const response = await fetch(`${getApiUrl(API_ENDPOINTS.profile.skillsSearch)}?q=${skillSearch}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (response.ok) {
                    const data = await response.json();
                    setSearchResults(data);
                    setShowResults(true);
                }
            } catch (error) {
                console.error('Error searching skills:', error);
            }
        };

        const timeoutId = setTimeout(searchSkills, 300);
        return () => clearTimeout(timeoutId);
    }, [skillSearch]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
                setShowResults(false);
            }
            if (positionRef.current && !positionRef.current.contains(event.target as Node)) {
                setShowPositionResults(false);
            }
            if (companyRef.current && !companyRef.current.contains(event.target as Node)) {
                setShowCompanyResults(false);
            }
            if (degreeRef.current && !degreeRef.current.contains(event.target as Node)) {
                setShowDegreeResults(false);
            }
            if (fieldOfStudyRef.current && !fieldOfStudyRef.current.contains(event.target as Node)) {
                setShowFieldOfStudyResults(false);
            }
            if (expRoleRef.current && !expRoleRef.current.contains(event.target as Node)) {
                setShowExpRoleResults(false);
            }
            if (expCompanyRef.current && !expCompanyRef.current.contains(event.target as Node)) {
                setShowExpCompanyResults(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Reset submitting state on unmount to prevent loading state persisting
    useEffect(() => {
        return () => {
            setIsSubmitting(false);
        };
    }, []);

    // Debounced job role search for current_position
    useEffect(() => {
        if (positionSearch.length < 2) { setPositionResults([]); return; }
        setIsPositionLoading(true);
        const id = setTimeout(async () => {
            try {
                const token = await getToken();
                const res = await fetch(
                    `${getApiUrl(API_ENDPOINTS.companies.jobRolesSearch)}?q=${encodeURIComponent(positionSearch)}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (res.ok) {
                    const json = await res.json();
                    setPositionResults(json.data || []);
                    setShowPositionResults(true);
                }
            } catch { /* silent */ } finally {
                setIsPositionLoading(false);
            }
        }, 300);
        return () => clearTimeout(id);
    }, [positionSearch]); // eslint-disable-line react-hooks/exhaustive-deps

    // Debounced company name search for current_company
    useEffect(() => {
        if (companySearch.length < 2) { setCompanyResults([]); return; }
        const id = setTimeout(async () => {
            try {
                const token = await getToken();
                const res = await fetch(
                    `${getApiUrl(API_ENDPOINTS.companies.suggestNames)}?q=${encodeURIComponent(companySearch)}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (res.ok) {
                    const json = await res.json();
                    // Deduplicate by company_name
                    const uniqueCompanies = (json.data || []).filter((company: any, index: number, self: any[]) =>
                        index === self.findIndex((c) => c.company_name === company.company_name)
                    );
                    setCompanyResults(uniqueCompanies);
                    setShowCompanyResults(true);
                }
            } catch { /* silent */ }
        }, 300);
        return () => clearTimeout(id);
    }, [companySearch]); // eslint-disable-line react-hooks/exhaustive-deps

    // Debounced search for degree
    useEffect(() => {
        if (degreeSearch.length < 2) { setDegreeResults([]); return; }
        setIsDegreeLoading(true);
        const id = setTimeout(() => {
            const results = masterDegrees.filter(d => d.name?.toLowerCase().includes(degreeSearch.toLowerCase()));
            setDegreeResults(results);
            setShowDegreeResults(true);
            setIsDegreeLoading(false);
        }, 300);
        return () => clearTimeout(id);
    }, [degreeSearch, masterDegrees]);

    // Debounced search for field of study
    useEffect(() => {
        if (fieldOfStudySearch.length < 2) { setFieldOfStudyResults([]); return; }
        setIsFieldOfStudyLoading(true);
        const id = setTimeout(() => {
            const results = masterFieldsOfStudy.filter(f => 
                (!formData.degree || f.degree?.name === formData.degree) && 
                f.name?.toLowerCase().includes(fieldOfStudySearch.toLowerCase())
            );
            setFieldOfStudyResults(results);
            setShowFieldOfStudyResults(true);
            setIsFieldOfStudyLoading(false);
        }, 300);
        return () => clearTimeout(id);
    }, [fieldOfStudySearch, masterFieldsOfStudy, formData.degree]);

    // Debounced role search for experience
    useEffect(() => {
        if (expRoleSearch.length < 2) { setExpRoleResults([]); return; }
        setIsExpRoleLoading(true);
        const id = setTimeout(async () => {
            try {
                const token = await getToken();
                const res = await fetch(
                    `${getApiUrl(API_ENDPOINTS.companies.jobRolesSearch)}?q=${encodeURIComponent(expRoleSearch)}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (res.ok) {
                    const json = await res.json();
                    setExpRoleResults(json.data || []);
                    setShowExpRoleResults(true);
                }
            } catch { /* silent */ }
        }, 300);
        return () => clearTimeout(id);
    }, [expRoleSearch]); // eslint-disable-line react-hooks/exhaustive-deps

    // Debounced company search for experience
    useEffect(() => {
        if (expCompanySearch.length < 2) { setExpCompanyResults([]); return; }
        const id = setTimeout(async () => {
            try {
                const token = await getToken();
                const res = await fetch(
                    `${getApiUrl(API_ENDPOINTS.companies.suggestNames)}?q=${encodeURIComponent(expCompanySearch)}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (res.ok) {
                    const json = await res.json();
                    // Deduplicate by company_name
                    const uniqueCompanies = (json.data || []).filter((company: any, index: number, self: any[]) =>
                        index === self.findIndex((c) => c.company_name === company.company_name)
                    );
                    setExpCompanyResults(uniqueCompanies);
                    setShowExpCompanyResults(true);
                }
            } catch { /* silent */ }
        }, 300);
        return () => clearTimeout(id);
    }, [expCompanySearch]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleSelectSkill = (skill: any) => {
        if (type === 'experience' || type === 'projects') {
            if (expSelectedSkills.find(s => s.id === skill.id)) {
                setSkillSearch('');
                setShowResults(false);
                return;
            }
            setExpSelectedSkills([...expSelectedSkills, skill]);
        } else {
            if (selectedSkills.find(s => s.id === skill.id)) return;
            setSelectedSkills([...selectedSkills, {
                ...skill,
                proficiency: 1,
                yearsExperience: '',
                lastUsedYear: String(currentYear)
            }]);
        }
        setSkillSearch('');
        setShowResults(false);
    };

    const handleRemoveSkill = (skillId: number) => {
        if (type === 'experience' || type === 'projects') {
            setExpSelectedSkills(expSelectedSkills.filter(s => s.id !== skillId));
        } else {
            setSelectedSkills(selectedSkills.filter(s => s.id !== skillId));
        }
    };

    // Handler for opening suggestion modal
    const handleOpenSuggestionModal = (value: string, context: 'experience_role' | 'current_position') => {
        setSuggestionValue(value);
        setSuggestionContext(context);
        setShowSuggestionModal(true);
    };

    // Handler for successful suggestion submission
    const handleSuggestionSuccess = (name: string) => {
        if (suggestionContext === 'experience_role') {
            setFormData(prev => ({ ...prev, title: name, job_role_id: null, exp_role_valid: true }));
            setShowExpRoleResults(false);
            setValidationErrors(prev => ({ ...prev, title: '' }));
            showToast('Your suggestion has been submitted for admin approval');
        } else if (suggestionContext === 'current_position') {
            setFormData(prev => ({ ...prev, current_position: name, current_position_valid: true }));
            setShowPositionResults(false);
            showToast('Your suggestion has been submitted for admin approval');
        } else if (suggestionContext === 'degree') {
            setFormData(prev => ({ ...prev, degree: name, field_of_study: '' }));
            setDegreeSearch(name);
            setShowDegreeResults(false);
            showToast('Your suggestion has been submitted for admin approval');
        } else if (suggestionContext === 'field_of_study') {
            setFormData(prev => ({ ...prev, field_of_study: name }));
            setFieldOfStudySearch(name);
            setShowFieldOfStudyResults(false);
            showToast('Your suggestion has been submitted for admin approval');
        } else if (suggestionContext === 'skills') {
            const newSkill = {
                id: Date.now(), // Temp ID
                name: name,
                proficiency: 1,
                yearsExperience: 0,
                lastUsedYear: new Date().getFullYear()
            };
            if (type === 'about') {
                setSelectedSkills(prev => {
                    if (!prev.find(s => s.name.toLowerCase() === name.toLowerCase())) {
                        return [...prev, newSkill];
                    }
                    return prev;
                });
            } else if (type === 'experience' || type === 'projects') {
                setExpSelectedSkills(prev => {
                    if (!prev.find(s => s.name.toLowerCase() === name.toLowerCase())) {
                        return [...prev, newSkill];
                    }
                    return prev;
                });
            }
            setSkillSearch('');
            setShowResults(false);
            showToast('Your suggestion has been submitted for admin approval');
        }
        setShowSuggestionModal(false);
    };

    const handleSkillDetailChange = (skillId: number, field: string, value: any) => {
        setSelectedSkills(selectedSkills.map(s => s.id === skillId ? { ...s, [field]: value } : s));
    };

    const handleMediaUpload = async (file: File) => {
        const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
        const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

        if (!cloudName || !uploadPreset) {
            console.error('Missing Cloudinary configuration');
            return;
        }

        try {
            setIsMediaUploading(true);
            const data = new FormData();
            data.append('file', file);
            data.append('upload_preset', uploadPreset);

            const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
                method: 'POST',
                body: data,
            });

            if (response.ok) {
                const payload = await response.json();
                const url = payload.secure_url;

                // Update the appropriate field based on section type
                const fieldName = type === 'projects' ? 'project_url' : 'credential_url';
                setFormData(prev => ({ ...prev, [fieldName]: url }));
            }
        } catch (error) {
            console.error('Media upload failed:', error);
        } finally {
            setIsMediaUploading(false);
        }
    };

    const normalizeDate = (value?: any) => {
        if (!value) return undefined;

        // Handle Date objects
        if (value instanceof Date) {
            if (isNaN(value.getTime())) return undefined;
            return value.toISOString().split('T')[0];
        }

        // Ensure we're dealing with a string
        const dateStr = String(value);

        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

        const match = dateStr.match(/^(\d{2})-(\d{2})-(\d{4})$/);
        if (match) {
            const [, day, month, year] = match;
            return `${year}-${month}-${day}`;
        }

        const parsed = new Date(dateStr);
        if (!Number.isNaN(parsed.getTime())) {
            return parsed.toISOString().slice(0, 10);
        }

        return undefined;
    };

    const handleSubmit = async () => {
        // Validate experience form
        if (type === 'experience') {
            const errors: Record<string, string> = {};
            if (!formData.title?.trim()) {
                errors.title = 'Role is required';
            } else if (!allowJobRoleSuggestions && !formData.job_role_id) {
                errors.title = 'Please select a valid job role from the suggestions';
            }
            if (!formData.company_name?.trim()) errors.company_name = 'Company is required';
            if (!formData.start_date) {
                errors.start_date = 'Start date is required';
            } else {
                const start = new Date(formData.start_date);
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                if (start > today) errors.start_date = 'Start date cannot be in the future';
            }
            if (!formData.is_current && formData.end_date) {
                const start = new Date(formData.start_date);
                const end = new Date(formData.end_date);
                if (end <= start) errors.end_date = 'End date must be after start date';
            }
            if (Object.keys(errors).length > 0) {
                setValidationErrors(errors);
                const modalBody = document.querySelector('.overflow-y-auto');
                if (modalBody) {
                    modalBody.scrollTo({ top: 0, behavior: 'smooth' });
                }
                if (errors.title && expRoleRef.current) {
                    const input = expRoleRef.current.querySelector('input');
                    if (input) input.focus();
                }
                return;
            }
        }
        setValidationErrors({});
        try {
            setIsSubmitting(true);
            const token = await getToken();

            if (!token) {
                console.error("No token found");
                return;
            }

            // Handle experience form submission
            if (type === 'experience') {
                const experienceData = {
                    job_role_id: formData.job_role_id,
                    title: formData.title, // Include title for custom/suggested roles
                    company_name: formData.company_name || formData.company || '',
                    start_date: normalizeDate(formData.start_date || formData.startDate) || new Date().toISOString().split('T')[0],
                    end_date: formData.is_current ? null : normalizeDate(formData.end_date || formData.endDate),
                    is_current: formData.is_current !== undefined ? !!formData.is_current : (!!formData.isCurrent || false),
                    description: formData.description || '',
                    skill_ids: expSelectedSkills.map(s => s.id),
                };

                if (formData.id) {
                    const { updateExperience } = await import('../../../store/slices/profile/experienceSlice');
                    await dispatch(updateExperience({ token, id: formData.id, data: experienceData })).unwrap();
                    showToast('Experience updated successfully');
                } else {
                    await dispatch(createExperience({ token, data: experienceData })).unwrap();
                    showToast('Experience added successfully');
                }
                onClose(true);
                return;
            }


            // Handle education form submission
            if (type === 'education') {
                const educationData = {
                    school_name: formData.school_name || formData.schoolName || '',
                    degree: formData.degree || '',
                    field_of_study: formData.field_of_study || formData.fieldOfStudy || '',
                    start_date: normalizeDate(formData.start_date || formData.startDate) || '',
                    end_date: normalizeDate(formData.end_date || formData.endDate) || '',
                    gpa: formData.gpa ? String(formData.gpa) : undefined,
                    location: formData.location || '',
                    description: formData.description || '',
                };

                const { updateEducation } = await import('../../../store/slices/profile/educationSlice');

                if (formData.id) {
                    await dispatch(updateEducation({ token, id: formData.id, data: educationData })).unwrap();
                    showToast('Education updated successfully');
                } else {
                    await dispatch(createEducation({ token, data: educationData })).unwrap();
                    showToast('Education added successfully');
                }
                onClose(true);
                return;
            }

            // Handle projects form submission
            if (type === 'projects') {
                const projectData = {
                    title: formData.title || '',
                    description: formData.description || '',
                    project_url: formData.project_url || formData.projectUrl || '',
                    technologies: formData.technologies || '',
                    start_date: normalizeDate(formData.start_date || formData.startDate) || new Date().toISOString().split('T')[0],
                    end_date: normalizeDate(formData.end_date || formData.endDate) || null,
                    skill_ids: expSelectedSkills.map(s => s.id), // Reusing expSelectedSkills for project skills in the modal
                };

                const { createProject, updateProject } = await import('../../../store/slices/profile/projectSlice');

                if (formData.id) {
                    await dispatch(updateProject({ token, id: formData.id, data: projectData })).unwrap();
                    showToast('Project updated successfully');
                } else {
                    await dispatch(createProject({ token, data: projectData })).unwrap();
                    showToast('Project added successfully');
                }
                onClose(true);
                return;
            }

            // Handle certifications form submission
            if (type === 'certifications') {
                // Validate required fields
                if (!formData.name || !formData.name.trim()) {
                    showToast('Certification name is required');
                    setIsSubmitting(false);
                    return;
                }
                if (!formData.issuer || !formData.issuer.trim()) {
                    showToast('Issuing organization is required');
                    setIsSubmitting(false);
                    return;
                }

                const certificationData = {
                    name: formData.name?.trim() || undefined,
                    issuer: formData.issuer?.trim() || undefined,
                    issue_date: normalizeDate(formData.issue_date),
                    expiry_date: normalizeDate(formData.expiry_date) || undefined,
                    credential_id: formData.credential_id?.trim() || undefined,
                    credential_url: formData.credential_url?.trim() || undefined,
                };

                // Filter out undefined values
                const filteredData = Object.fromEntries(
                    Object.entries(certificationData).filter(([_, v]) => v !== undefined)
                );

                console.log('=== CERTIFICATION DEBUG ===');
                console.log('formData:', formData);
                console.log('certificationData being sent:', filteredData);
                console.log('=========================');

                const { createCertification, updateCertification } = await import('../../../store/slices/profile/certificationSlice');

                if (formData.id) {
                    await dispatch(updateCertification({ token, id: formData.id, data: filteredData })).unwrap();
                    showToast('Certification updated successfully');
                } else {
                    await dispatch(createCertification({ token, data: filteredData })).unwrap();
                    showToast('Certification added successfully');
                }
                onClose(true);
                return;
            }

            // Handle publications form submission
            if (type === 'publications') {
                // Validate required fields
                const typeValue = formData.type?.trim() || '';
                const titleValue = formData.title?.trim() || '';

                if (!typeValue) {
                    showToast('Publication type is required');
                    setIsSubmitting(false);
                    return;
                }
                if (!titleValue) {
                    showToast('Publication title is required');
                    setIsSubmitting(false);
                    return;
                }

                const publicationData = {
                    type: typeValue,
                    title: titleValue,
                    authors: formData.authors?.trim() || undefined,
                    journal: formData.journal?.trim() || undefined,
                    volume: formData.volume?.trim() || undefined,
                    issue: formData.issue?.trim() || undefined,
                    issue_date: normalizeDate(formData.issue_date) || undefined,
                    url: formData.url?.trim() || undefined,
                    abstract: formData.abstract?.trim() || undefined,
                };

                // Filter out undefined values and empty strings
                const filteredData = Object.fromEntries(
                    Object.entries(publicationData).filter(([_, v]) => v !== undefined && v !== '')
                );

                console.log('Publication submission data:', filteredData);

                const { createPublication, updatePublication } = await import('../../../store/slices/profile/publicationSlice');

                try {
                    if (formData.id) {
                        await dispatch(updatePublication({ token, id: formData.id, data: filteredData })).unwrap();
                        showToast('Publication updated successfully');
                    } else {
                        await dispatch(createPublication({ token, data: filteredData })).unwrap();
                        showToast('Publication added successfully');
                    }
                    onClose(true);
                } catch (pubError: any) {
                    console.error('Publication API error:', {
                        status: pubError.response?.status,
                        data: pubError.response?.data,
                        filteredData: filteredData
                    });
                    showToast(pubError.response?.data?.message?.[0] || 'Failed to save publication');
                }
                return;
            }

            // Handle social-links form submission
            if (type === 'social-links') {
                const payload = {
                    github_url: formData.github_url?.trim() || undefined,
                    linkedin_url: formData.linkedin_url?.trim() || undefined,
                };

                // Filter out undefined values
                const filteredData = Object.fromEntries(
                    Object.entries(payload).filter(([_, v]) => v !== undefined)
                );

                await dispatch(updateUserProfile({ token, data: filteredData })).unwrap();
                await dispatch(fetchUserProfile({ token })).unwrap();
                showToast('Social links updated successfully');
                onClose(true);
                return;
            }

            // Handle work-authorization form submission
            if (type === 'work-authorization') {
                const errors: Record<string, string> = {};

                // Validate authorization type
                if (!formData.wa_type_id) {
                    errors.wa_type_id = 'Authorization type is required';
                }

                // Check if "Other" is selected - find the selected type name
                const selectedType = workAuthorizationTypes.find((t: any) => Number(t.id) === Number(formData.wa_type_id));
                const isOtherSelected = selectedType && selectedType.name && selectedType.name.toLowerCase().includes('other');

                // Validate custom type name if "Other" is selected
                if (isOtherSelected && !formData.custom_type_name?.trim()) {
                    errors.custom_type_name = 'Please specify the visa/authorization type';
                }

                // Comprehensive date validation
                const today = new Date();
                today.setHours(0, 0, 0, 0); // Reset time to start of day for accurate comparison

                // Validate start date
                if (formData.start_date) {
                    const startDate = new Date(formData.start_date);
                    startDate.setHours(0, 0, 0, 0);

                    // Start date cannot be in the future
                    if (startDate > today) {
                        errors.start_date = 'Start date cannot be in the future';
                    }
                }

                // Validate end date
                if (formData.end_date) {
                    const endDate = new Date(formData.end_date);
                    endDate.setHours(0, 0, 0, 0);

                    // End date cannot be in the past
                    if (endDate < today) {
                        errors.end_date = 'End date cannot be in the past';
                    }

                    // If both dates are provided, validate relationship
                    if (formData.start_date) {
                        const startDate = new Date(formData.start_date);
                        startDate.setHours(0, 0, 0, 0);

                        // End date must be after start date (not same day)
                        if (endDate <= startDate) {
                            errors.end_date = 'End date must be after start date (same day not allowed)';
                        }

                        // Additional check: end date must be at least 1 day after start date
                        const daysDifference = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
                        if (daysDifference < 1) {
                            errors.end_date = 'End date must be at least 1 day after start date';
                        }
                    }
                }

                if (Object.keys(errors).length > 0) {
                    setValidationErrors(errors);
                    setIsSubmitting(false);
                    const modalBody = document.querySelector('.overflow-y-auto');
                    if (modalBody) {
                        modalBody.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                    return;
                }

                setValidationErrors({});

                const validWaTypeIds = new Set(
                    workAuthorizationTypes
                        .map((authType: any) => Number(authType.id))
                        .filter((id: number) => Number.isFinite(id) && id > 0)
                );

                if (validWaTypeIds.size === 0) {
                    showToast('Work authorization types are not loaded. Please refresh and try again.');
                    setIsSubmitting(false);
                    return;
                }

                const sharedWorkAuthData = {
                    start_date: normalizeDate(formData.start_date) || undefined,
                    end_date: normalizeDate(formData.end_date) || undefined,
                    source: formData.source?.trim() || undefined,
                    custom_type_name: formData.custom_type_name?.trim() || undefined,
                };

                // Edit existing row (single item) - user can only have ONE work authorization
                if (formData.id) {
                    const selectedId = Number(formData.wa_type_id);
                    if (!validWaTypeIds.has(selectedId)) {
                        showToast('Please select a valid authorization type from the list.');
                        setIsSubmitting(false);
                        return;
                    }

                    const workAuthData = {
                        wa_type_id: selectedId,
                        ...sharedWorkAuthData,
                    };

                    const endpoint = `${getApiUrl(API_ENDPOINTS.profile.base)}/work-authorizations/${formData.id}`;

                    const response = await fetch(endpoint, {
                        method: 'PATCH',
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify(workAuthData)
                    });

                    if (!response.ok) {
                        const errorData = await response.json();
                        throw new Error(errorData.message || 'Failed to save work authorization');
                    }

                    showToast('Work authorization updated successfully');
                    onClose(true);
                    return;
                }

                // Create new row (single selection only - user can only have ONE work authorization)
                const selectedId = Number(formData.wa_type_id);
                if (!validWaTypeIds.has(selectedId)) {
                    showToast('Please select a valid authorization type from the list.');
                    setIsSubmitting(false);
                    return;
                }

                const endpoint = `${getApiUrl(API_ENDPOINTS.profile.base)}/work-authorizations`;
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ wa_type_id: selectedId, ...sharedWorkAuthData })
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || 'Failed to save work authorization');
                }

                showToast('Work authorization added successfully');
                onClose(true);
                return;

            }

            // Handle profile/about form submission
            if (type === 'about') {
                const response = await fetch(getApiUrl(API_ENDPOINTS.profile.about), {
                    method: 'PATCH',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        about: formData.about,
                        skills: selectedSkills.map(s => ({
                            skillId: s.id,
                            proficiency: Number(s.proficiency),
                            yearsExperience: Math.max(0, Number(s.yearsExperience) || 0),
                            lastUsedYear: clampNumber(Number(s.lastUsedYear) || currentYear, 1900, currentYear)
                        }))
                    })
                });

                if (!response.ok) throw new Error('Failed to update about section');
                showToast('About section updated successfully');
                onClose(true);
                dispatch(fetchUserProfile({ token }));
                return;
            }

            const payload: any = {};
            
            // Only include fields that have actually changed
            if (formData.first_name !== initialData?.first_name) payload.first_name = formData.first_name;
            if (formData.last_name !== initialData?.last_name) payload.last_name = formData.last_name;
            if (formData.preferred_name !== initialData?.preferred_name) payload.preferred_name = formData.preferred_name;
            if (formData.pronoun !== initialData?.pronoun) payload.pronoun = formData.pronoun;
            if (formData.current_position !== initialData?.current_position) payload.current_position = formData.current_position;
            if (formData.current_company !== initialData?.current_company) payload.current_company = formData.current_company;
            if (formData.current_company_start_date !== initialData?.current_company_start_date) payload.current_company_start_date = formData.current_company_start_date;
            if (formData.university !== initialData?.university) payload.university = formData.university;
            if (formData.industry !== initialData?.industry) payload.industry = formData.industry;
            if (formData.city !== initialData?.city) payload.city = formData.city;
            if (formData.state !== initialData?.state) payload.state = formData.state;
            if (formData.country !== initialData?.country) payload.country = formData.country;
            if (formData.currently_active_on !== initialData?.currently_active_on) payload.currently_active_on = formData.currently_active_on;
            if (formData.website_url !== initialData?.website_url) payload.website_url = formData.website_url;
            if (formData.website_label !== initialData?.website_label) payload.website_label = formData.website_label;
            if (formData.degree !== initialData?.degree) payload.degree = formData.degree;
            if (formData.field_of_study !== initialData?.field_of_study) payload.field_of_study = formData.field_of_study;
            if (formData.about !== initialData?.about) payload.about = formData.about;
            if (formData.phone_number !== initialData?.phone_number) payload.phone_number = formData.phone_number;

            // If no fields changed, don't send update
            if (Object.keys(payload).length === 0) {
                showToast('No changes to save');
                setIsSubmitting(false);
                onClose();
                return;
            }

            // Validate current_position for main profile if suggestions are disabled
            if (!type && !allowJobRoleSuggestions && formData.current_position && !formData.current_position_valid) {
                setValidationErrors({ current_position: 'Please select a valid job role from the suggestions' });
                setIsSubmitting(false);
                const modalBody = document.querySelector('.overflow-y-auto');
                if (modalBody) {
                    modalBody.scrollTo({ top: 0, behavior: 'smooth' });
                }
                if (positionRef.current) {
                    const input = positionRef.current.querySelector('input');
                    if (input) input.focus();
                }
                return;
            }

            await dispatch(updateUserProfile({ token, data: payload })).unwrap();

            showToast('Profile updated successfully');
            onClose(true);
        } catch (error: any) {
            console.error('Error updating profile:', error);
            showToast(error.message || 'Failed to save changes. Please try again.');
            // Detailed error logging for publications to help debug 500 errors
            if (type === 'publications') {
                console.error('Publication submission failed:', {
                    payload: formData,
                    errorResponse: error.response?.data,
                    statusCode: error.response?.status
                });
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCancel = () => {
        setIsSubmitting(false);
        setValidationErrors({});
        onClose();
    };

    const submitButtonText = isEditMode ? 'Save Changes' : 'Save';

    // Common Button Style
    const SubmitButton = ({ text = submitButtonText }: { text?: string }) => (
        <div className="flex justify-end pt-3 sm:pt-6 2xl:pt-8">
            <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex items-center gap-2 bg-[#059669] text-white px-4 py-2 md:px-6 md:py-2.5 2xl:px-10 2xl:py-4 rounded-lg 2xl:rounded-xl font-bold text-xs md:text-sm 2xl:text-base hover:bg-[#047857] transition-all shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
            >
                {isSubmitting && (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                )}
                {isSubmitting ? 'Saving...' : text}
            </button>
        </div>
    );

    const renderFields = () => {
        switch (type) {
            case 'about':
                return (
                    <div className="space-y-4 md:space-y-6 2xl:space-y-10">
                        {/* About Section */}
                        <div className="space-y-1.5 md:space-y-2 2xl:space-y-4">
                            <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic">Tell others about yourself, your interests, and your goals</p>
                            <textarea
                                name="about"
                                onChange={handleChange}
                                value={formData.about || ''}
                                className="w-full bg-[#F1F5F9] border-none rounded-lg md:rounded-xl p-3 md:p-4 2xl:p-6 text-xs md:text-sm 2xl:text-base text-gray-700 placeholder-gray-400 focus:ring-2 focus:ring-[#059669] focus:outline-none resize-none min-h-[100px] md:min-h-[120px] 2xl:min-h-[200px]"
                                placeholder="Write Something About Yourself..."
                            ></textarea>
                        </div>

                        {/* Skill Set Section */}
                        <div className="space-y-1.5 md:space-y-2 pt-1 md:pt-2 2xl:pt-4 2xl:space-y-4">
                            <h3 className="text-sm md:text-lg 2xl:text-xl font-bold text-[#0F1729]">Add Skill Set</h3>
                            <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium">Show your top skills — add up to 5 skills you want to be known for. They'll also appear in your Skills section</p>

                            {/* Selected Skills */}
                            <div className="space-y-3 mb-4">
                                {selectedSkills.map((skill) => (
                                    <div key={skill.id} className="bg-white border border-gray-200 rounded-lg p-3 md:p-4 shadow-sm">
                                        <div className="flex justify-between items-center mb-3">
                                            <span className="font-bold text-[#0F172A] text-sm md:text-base 2xl:text-base">{skill.name}</span>
                                            <div className="flex items-center gap-3">
                                                <button 
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        setSkillSearch(skill.name);
                                                        handleRemoveSkill(skill.id);
                                                        searchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                        const input = searchRef.current?.querySelector('input');
                                                        if (input) input.focus();
                                                    }}
                                                    className="text-gray-400 hover:text-[#059669] transition-colors"
                                                    title="Edit skill"
                                                >
                                                    <Edit2 className="w-4 h-4 md:w-5 md:h-5 2xl:w-6 2xl:h-6" />
                                                </button>
                                                <button type="button" onClick={() => handleRemoveSkill(skill.id)} className="text-red-500 hover:text-red-700 transition-colors" title="Remove skill">
                                                    <X className="w-4 h-4 md:w-5 md:h-5 2xl:w-6 2xl:h-6" />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                            <div>
                                                <label className="block text-[10px] md:text-xs 2xl:text-base font-medium text-gray-500 mb-1">Proficiency (1-10)</label>
                                                <select
                                                    value={skill.proficiency || 1}
                                                    onChange={(e) => handleSkillDetailChange(skill.id, 'proficiency', e.target.value)}
                                                    className="w-full bg-[#F1F5F9] border-none rounded-md py-1.5 px-2 text-xs md:text-sm 2xl:text-base"
                                                >
                                                    {[...Array(10)].map((_, i) => (
                                                        <option key={i + 1} value={i + 1}>{i + 1}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] md:text-xs 2xl:text-base font-medium text-gray-500 mb-1">Years Exp</label>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    pattern="[0-9]*"
                                                    maxLength={2}
                                                    value={String(skill.yearsExperience ?? '')}
                                                    onFocus={(e) => e.currentTarget.select()}
                                                    onChange={(e) => {
                                                        const digits = onlyDigits(e.target.value, 2);
                                                        handleSkillDetailChange(skill.id, 'yearsExperience', digits);
                                                    }}
                                                    onBlur={() => {
                                                        handleSkillDetailChange(
                                                            skill.id,
                                                            'yearsExperience',
                                                            normalizeYearsExperience(skill.yearsExperience),
                                                        );
                                                    }}
                                                    className="w-full bg-[#F1F5F9] border-none rounded-md py-1.5 px-2 text-xs md:text-sm 2xl:text-base"
                                                    placeholder="4"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] md:text-xs 2xl:text-base font-medium text-gray-500 mb-1">Last Used</label>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    pattern="[0-9]*"
                                                    maxLength={4}
                                                    value={String(skill.lastUsedYear ?? '')}
                                                    onChange={(e) => {
                                                        const digits = onlyDigits(e.target.value, 4);
                                                        if (!digits) {
                                                            handleSkillDetailChange(skill.id, 'lastUsedYear', '');
                                                            return;
                                                        }
                                                        handleSkillDetailChange(skill.id, 'lastUsedYear', digits);
                                                    }}
                                                    onBlur={() => {
                                                        const normalized = normalizeLastUsedYear(skill.lastUsedYear) || String(currentYear);
                                                        handleSkillDetailChange(skill.id, 'lastUsedYear', normalized);
                                                    }}
                                                    className="w-full bg-[#F1F5F9] border-none rounded-md py-1.5 px-2 text-xs md:text-sm 2xl:text-base"
                                                    placeholder={String(currentYear)}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="relative" ref={searchRef}>
                                <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    type="text"
                                    value={skillSearch}
                                    onChange={(e) => setSkillSearch(e.target.value)}
                                    onFocus={() => setShowResults(true)}
                                    className="w-full bg-[#F1F5F9] border-none rounded-lg md:rounded-xl py-2 md:py-3 2xl:py-5 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-base text-gray-700 placeholder-gray-400 focus:ring-2 focus:ring-[#059669] focus:outline-none"
                                    placeholder="Search Your Skills"
                                />

                                {showResults && skillSearch.length >= 2 && type === 'about' && (
                                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                                        {searchResults.length > 0 ? (
                                            <>
                                                {searchResults.map((skill) => (
                                                    <button
                                                        key={skill.id}
                                                        onClick={() => handleSelectSkill(skill)}
                                                        className="w-full text-left px-4 py-2 hover:bg-gray-100 text-xs md:text-sm 2xl:text-base"
                                                    >
                                                        {skill.name}
                                                    </button>
                                                ))}
                                                {allowSkillSuggestions && !searchResults.some(r => r.name.toLowerCase() === skillSearch.toLowerCase()) && (
                                                    <button type="button"
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                            handleOpenSuggestionModal(skillSearch, 'skills');
                                                        }}
                                                        className="w-full text-left px-4 py-2 hover:bg-gray-50 text-xs md:text-sm border-t border-gray-100 text-[#059669] font-medium italic"
                                                    >Suggest / Add "{skillSearch}"</button>
                                                )}
                                            </>
                                        ) : (
                                            <>
                                                <div className="px-4 py-3 text-xs md:text-sm text-gray-500 italic border-b border-gray-50">No skills found</div>
                                                {allowSkillSuggestions && (
                                                    <button type="button"
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                            handleOpenSuggestionModal(skillSearch, 'skills');
                                                        }}
                                                        className="w-full text-left px-4 py-2 hover:bg-gray-50 text-xs md:text-sm border-t border-gray-100 text-[#059669] font-medium italic"
                                                    >Suggest / Add "{skillSearch}"</button>
                                                )}
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        <SubmitButton />
                    </div>
                );

            case 'experience':
                return (
                    <div className="space-y-3.5 md:space-y-5 2xl:space-y-8">
                        <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic -mt-1">Tell others about Current job experience, your interests, and your goals</p>

                        <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                            {/* Role */}
                            <div>
                                <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Role *</label>
                                <div className="relative" ref={expRoleRef}>
                                    <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7 z-10" />
                                    <input
                                        name="title"
                                        type="text"
                                        autoComplete="off"
                                        value={formData.title ?? ''}
                                        onChange={(e) => {
                                            handleChange(e);
                                            setExpRoleSearch(e.target.value);
                                            setFormData(prev => ({ ...prev, job_role_id: null, exp_role_valid: false }));
                                        }}
                                        onFocus={() => expRoleSearch.length >= 2 && setShowExpRoleResults(true)}
                                        onBlur={(e) => {
                                            // Don't clear if user is clicking on a dropdown button
                                            const relatedTarget = e.relatedTarget as HTMLElement;
                                            if (relatedTarget?.closest('.absolute.z-20')) {
                                                return;
                                            }
                                            setTimeout(() => {
                                                if (!showSuggestionModal) {
                                                    setFormData(prev => {
                                                        if (!allowJobRoleSuggestions && !prev.exp_role_valid && !prev.job_role_id) {
                                                            setExpRoleSearch('');
                                                            return { ...prev, title: '' };
                                                        }
                                                        return prev;
                                                    });
                                                }
                                            }, 200);
                                        }}
                                        className={`w-full border rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none ${validationErrors.title ? 'border-red-400' : 'border-gray-200'}`}
                                        placeholder="Frontend Developer"
                                    />
                                    {showExpRoleResults && (
                                        <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-52 overflow-y-auto">
                                            {isExpRoleLoading ? (
                                                <div className="px-4 py-3 text-sm text-gray-500 italic">Loading...</div>
                                            ) : expRoleResults.length > 0 ? (
                                                <>
                                                    {expRoleResults.map((r) => (
                                                        <button key={r.id} type="button"
                                                            onClick={() => {
                                                                setFormData(prev => ({ ...prev, title: r.name, job_role_id: r.id, exp_role_valid: true }));
                                                                setExpRoleSearch(r.name);
                                                                setShowExpRoleResults(false);
                                                                setValidationErrors(prev => ({ ...prev, title: '' }));
                                                            }}
                                                            className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-xs md:text-sm border-b border-gray-50 last:border-none"
                                                        >{r.name}</button>
                                                    ))}
                                                    {allowJobRoleSuggestions && !expRoleResults.some(r => r.name.toLowerCase() === expRoleSearch.toLowerCase()) && (
                                                        <button type="button"
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                handleOpenSuggestionModal(expRoleSearch, 'experience_role');
                                                            }}
                                                            className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-xs md:text-sm border-t border-gray-100 text-[#059669] font-medium italic"
                                                        >Suggest / Add "{expRoleSearch}"</button>
                                                    )}
                                                </>
                                            ) : expRoleSearch.length >= 2 ? (
                                                <>
                                                    <div className="px-4 py-3 text-xs md:text-sm text-gray-500 italic border-b border-gray-50">No job role found</div>
                                                    {allowJobRoleSuggestions && (
                                                        <button type="button"
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                handleOpenSuggestionModal(expRoleSearch, 'experience_role');
                                                            }}
                                                            className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-xs md:text-sm border-t border-gray-100 text-[#059669] font-medium italic"
                                                        >Suggest / Add "{expRoleSearch}"</button>
                                                    )}
                                                </>
                                            ) : null}
                                        </div>
                                    )}
                                </div>
                                {validationErrors.title && <p className="text-red-500 text-xs mt-1">{validationErrors.title}</p>}
                            </div>

                            {/* Company */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Company *</label>
                                <div className="relative" ref={expCompanyRef}>
                                    <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7 z-10" />
                                    <input
                                        name="company_name"
                                        type="text"
                                        autoComplete="off"
                                        value={formData.company_name ?? ''}
                                        onChange={(e) => {
                                            handleChange(e);
                                            setExpCompanySearch(e.target.value);
                                        }}
                                        onFocus={() => expCompanySearch.length >= 2 && setShowExpCompanyResults(true)}
                                        className={`w-full border rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none ${validationErrors.company_name ? 'border-red-400' : 'border-gray-200'}`}
                                        placeholder="Google"
                                    />
                                    {showExpCompanyResults && expCompanyResults.length > 0 && (
                                        <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-52 overflow-y-auto">
                                            {expCompanyResults.map((r) => (
                                                <button key={r.id} type="button"
                                                    onClick={() => {
                                                        setFormData(prev => ({ ...prev, company_name: r.company_name }));
                                                        setExpCompanySearch(r.company_name);
                                                        setShowExpCompanyResults(false);
                                                        setValidationErrors(prev => ({ ...prev, company_name: '' }));
                                                    }}
                                                    className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-xs md:text-sm border-b border-gray-50 last:border-none flex items-center gap-3"
                                                >
                                                    {r.logo_url ? (
                                                        <img src={r.logo_url} alt="" className="w-8 h-8 object-contain rounded" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                                                    ) : (
                                                        <div className="w-8 h-8 bg-gray-100 rounded flex items-center justify-center text-gray-400 text-xs font-bold">
                                                            {r.company_name[0]?.toUpperCase()}
                                                        </div>
                                                    )}
                                                    <span>{r.company_name}</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                {validationErrors.company_name && <p className="text-red-500 text-xs mt-1">{validationErrors.company_name}</p>}
                            </div>

                            {/* Dates */}
                            <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Start Date *</label>
                                    <div className="relative">
                                        <input
                                            ref={experienceStartDateInputRef}
                                            name="start_date"
                                            type="date"
                                            value={formData.start_date ?? ''}
                                            max={new Date().toISOString().split('T')[0]}
                                            onChange={(e) => {
                                                handleChange(e);
                                                setValidationErrors(prev => ({ ...prev, start_date: '', end_date: '' }));
                                            }}
                                            className={`w-full border rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 pr-10 md:pr-11 2xl:pr-14 text-xs md:text-sm 2xl:text-base text-gray-800 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-0 ${validationErrors.start_date ? 'border-red-400' : 'border-gray-200'}`}
                                        />
                                        <button
                                            type="button"
                                            onClick={openExperienceStartDatePicker}
                                            className="absolute right-2 md:right-3 2xl:right-5 top-1/2 -translate-y-1/2 text-black hover:text-black transition-colors"
                                            aria-label="Open experience start date picker"
                                        >
                                            <Calendar className="w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                        </button>
                                    </div>
                                    {validationErrors.start_date && <p className="text-red-500 text-xs mt-1">{validationErrors.start_date}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">End Date</label>
                                    <div className="relative">
                                        <input
                                            ref={experienceEndDateInputRef}
                                            name="end_date"
                                            type="date"
                                            value={formData.end_date ?? ''}
                                            min={formData.start_date || undefined}
                                            onChange={(e) => {
                                                handleChange(e);
                                                setValidationErrors(prev => ({ ...prev, end_date: '' }));
                                            }}
                                            disabled={formData.is_current}
                                            className={`w-full border rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 pr-10 md:pr-11 2xl:pr-14 text-xs md:text-sm 2xl:text-base text-gray-800 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed [&::-webkit-calendar-picker-indicator]:opacity-0 ${validationErrors.end_date ? 'border-red-400' : 'border-gray-200'}`}
                                        />
                                        <button
                                            type="button"
                                            onClick={openExperienceEndDatePicker}
                                            disabled={formData.is_current}
                                            className="absolute right-2 md:right-3 2xl:right-5 top-1/2 -translate-y-1/2 text-black hover:text-black transition-colors disabled:text-gray-300 disabled:cursor-not-allowed"
                                            aria-label="Open experience end date picker"
                                        >
                                            <Calendar className="w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                        </button>
                                    </div>
                                    {validationErrors.end_date && <p className="text-red-500 text-xs mt-1">{validationErrors.end_date}</p>}
                                </div>
                            </div>

                            {/* Currently Working Checkbox */}
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="is_current"
                                    name="is_current"
                                    checked={formData.is_current || false}
                                    onChange={(e) => {
                                        handleChange({ target: { name: 'is_current', value: e.target.checked } } as any);
                                        if (e.target.checked) setValidationErrors(prev => ({ ...prev, end_date: '' }));
                                    }}
                                    className="w-4 h-4 rounded border-gray-200 text-[#059669] focus:ring-[#059669]"
                                />
                                <label htmlFor="is_current" className="text-xs md:text-sm 2xl:text-base font-medium text-gray-700">
                                    I currently work here
                                </label>
                            </div>

                            {/* Description */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Description</label>
                                <textarea
                                    name="description"
                                    value={formData.description || ''}
                                    onChange={handleChange}
                                    rows={6}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl p-2.5 md:p-3 2xl:p-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none min-h-[120px] md:min-h-[160px] 2xl:min-h-[200px]"
                                    placeholder="Any Have Additional details about your education."
                                ></textarea>
                            </div>
                        </div>

                        {/* Skill Set Section in Experience */}
                        <div className="space-y-1.5 md:space-y-2 pt-3 md:pt-4 2xl:pt-8 2xl:space-y-4">
                            <h3 className="text-sm md:text-lg 2xl:text-xl font-bold text-[#0F1729]">Add Skill Set</h3>
                            <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium">Show your top skills — add up to 5 skills you want to be known for. They'll also appear in your Skills section</p>
                            {/* Selected Experience Skills */}
                            <div className="flex flex-wrap gap-2 mb-3">
                                {expSelectedSkills.map((skill) => (
                                    <div key={skill.id} className="bg-[#ECFDF5] text-[#059669] px-3 py-1.5 rounded-full flex items-center gap-2 text-xs md:text-sm font-medium border border-[#A7F3D0]">
                                        <span>{skill.name}</span>
                                        <button onClick={() => handleRemoveSkill(skill.id)} className="hover:text-red-500">
                                            <X size={14} />
                                        </button>
                                    </div>
                                ))}
                            </div>

                            <div className="relative" ref={type === 'experience' ? searchRef : null}>
                                <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    type="text"
                                    value={skillSearch}
                                    onChange={(e) => setSkillSearch(e.target.value)}
                                    onFocus={() => setShowResults(true)}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-base text-gray-700 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                    placeholder="Search Your Skills"
                                />

                                {showResults && searchResults.length > 0 && type === 'experience' && (
                                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                                        {searchResults.map((skill) => (
                                            <button
                                                key={skill.id}
                                                onClick={() => handleSelectSkill(skill)}
                                                className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-50 last:border-none text-xs md:text-sm 2xl:text-base transition-colors"
                                            >
                                                {skill.name}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <SubmitButton />
                    </div>
                );

            case 'education':
                return (
                    <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                        <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic -mt-1">Add details about your education.</p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                            {/* School */}
                            <div className="col-span-1 md:col-span-1">
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">School/Institution *</label>
                                <div className="relative">
                                    <GraduationCap className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                    <input
                                        name="school_name"
                                        type="text"
                                        onChange={handleChange}
                                        value={formData.school_name ?? ''}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                        placeholder="Enter school/college Name"
                                    />
                                </div>
                            </div>

                                                        {/* Degree */}
                            <div className="col-span-1 md:col-span-1">
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Degree *</label>
                                <div className="relative" ref={degreeRef}>
                                    <GraduationCap className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7 z-10" />
                                    <input
                                        name="degree"
                                        type="text"
                                        autoComplete="off"
                                        value={formData.degree ?? ''}
                                        onChange={(e) => {
                                            handleChange(e);
                                            setDegreeSearch(e.target.value);
                                            setFormData(prev => ({ ...prev, field_of_study: '' }));
                                        }}
                                        onFocus={() => degreeSearch.length >= 2 && setShowDegreeResults(true)}
                                        onBlur={(e) => {
                                            const relatedTarget = e.relatedTarget as HTMLElement;
                                            if (relatedTarget?.closest('.absolute.z-20')) return;
                                            setTimeout(() => {
                                                if (!showSuggestionModal) {
                                                    setFormData(prev => {
                                                        if (!allowDegreeSuggestions && !masterDegrees.some(r => r.name.toLowerCase() === prev.degree?.toLowerCase())) {
                                                            setDegreeSearch('');
                                                            return { ...prev, degree: '', field_of_study: '' };
                                                        }
                                                        return prev;
                                                    });
                                                }
                                            }, 200);
                                        }}
                                        className={`w-full border rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none ${validationErrors.degree ? 'border-red-400' : 'border-gray-200'}`}
                                        placeholder="Select Degree Field"
                                    />
                                    {showDegreeResults && (
                                        <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-52 overflow-y-auto">
                                            {isDegreeLoading ? (
                                                <div className="px-4 py-3 text-xs md:text-sm text-gray-500 italic">Loading...</div>
                                            ) : degreeResults.length > 0 ? (
                                                <>
                                                    {degreeResults.map((r) => (
                                                        <button key={r.id} type="button"
                                                            onClick={() => {
                                                                setFormData(prev => ({ ...prev, degree: r.name, field_of_study: '' }));
                                                                setDegreeSearch(r.name);
                                                                setShowDegreeResults(false);
                                                                setValidationErrors(prev => ({ ...prev, degree: '' }));
                                                            }}
                                                            className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-xs md:text-sm border-b border-gray-50 last:border-none"
                                                        >{r.name}</button>
                                                    ))}
                                                    {allowDegreeSuggestions && !degreeResults.some(r => r.name.toLowerCase() === degreeSearch.toLowerCase()) && (
                                                        <button type="button"
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                handleOpenSuggestionModal(degreeSearch, 'degree');
                                                            }}
                                                            className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-xs md:text-sm border-t border-gray-100 text-[#059669] font-medium italic"
                                                        >Suggest / Add "{degreeSearch}"</button>
                                                    )}
                                                </>
                                            ) : degreeSearch.length >= 2 ? (
                                                <>
                                                    <div className="px-4 py-3 text-xs md:text-sm text-gray-500 italic border-b border-gray-50">No degree found</div>
                                                    {allowDegreeSuggestions && (
                                                        <button type="button"
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                handleOpenSuggestionModal(degreeSearch, 'degree');
                                                            }}
                                                            className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-xs md:text-sm border-t border-gray-100 text-[#059669] font-medium italic"
                                                        >Suggest / Add "{degreeSearch}"</button>
                                                    )}
                                                </>
                                            ) : null}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div>
                            {/* Field of Study */}
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Field of Study *</label>
                            <div className="relative" ref={fieldOfStudyRef}>
                                <BookOpen className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7 z-10" />
                                <input
                                    name="field_of_study"
                                    type="text"
                                    autoComplete="off"
                                    value={formData.field_of_study ?? ''}
                                    onChange={(e) => {
                                        handleChange(e);
                                        setFieldOfStudySearch(e.target.value);
                                    }}
                                    onFocus={() => fieldOfStudySearch.length >= 2 && setShowFieldOfStudyResults(true)}
                                    onBlur={(e) => {
                                        const relatedTarget = e.relatedTarget as HTMLElement;
                                        if (relatedTarget?.closest('.absolute.z-20')) return;
                                        setTimeout(() => {
                                            if (!showSuggestionModal) {
                                                setFormData(prev => {
                                                    const validFields = masterFieldsOfStudy.filter(f => !prev.degree || f.degree?.name === prev.degree);
                                                    if (!allowFieldOfStudySuggestions && !validFields.some(r => r.name.toLowerCase() === prev.field_of_study?.toLowerCase())) {
                                                        setFieldOfStudySearch('');
                                                        return { ...prev, field_of_study: '' };
                                                    }
                                                    return prev;
                                                });
                                            }
                                        }, 200);
                                    }}
                                    className={`w-full border rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none ${validationErrors.field_of_study ? 'border-red-400' : 'border-gray-200'}`}
                                    placeholder="Select Field of Study"
                                />
                                {showFieldOfStudyResults && (
                                    <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-52 overflow-y-auto">
                                        {isFieldOfStudyLoading ? (
                                            <div className="px-4 py-3 text-xs md:text-sm text-gray-500 italic">Loading...</div>
                                        ) : fieldOfStudyResults.length > 0 ? (
                                            <>
                                                {fieldOfStudyResults.map((r) => (
                                                    <button key={r.id} type="button"
                                                        onClick={() => {
                                                            setFormData(prev => ({ ...prev, field_of_study: r.name }));
                                                            setFieldOfStudySearch(r.name);
                                                            setShowFieldOfStudyResults(false);
                                                            setValidationErrors(prev => ({ ...prev, field_of_study: '' }));
                                                        }}
                                                        className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-xs md:text-sm border-b border-gray-50 last:border-none"
                                                    >{r.name}</button>
                                                ))}
                                                {allowFieldOfStudySuggestions && !fieldOfStudyResults.some(r => r.name.toLowerCase() === fieldOfStudySearch.toLowerCase()) && (
                                                    <button type="button"
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                            handleOpenSuggestionModal(fieldOfStudySearch, 'field_of_study');
                                                        }}
                                                        className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-xs md:text-sm border-t border-gray-100 text-[#059669] font-medium italic"
                                                    >Suggest / Add "{fieldOfStudySearch}"</button>
                                                )}
                                            </>
                                        ) : fieldOfStudySearch.length >= 2 ? (
                                            <>
                                                <div className="px-4 py-3 text-xs md:text-sm text-gray-500 italic border-b border-gray-50">No field of study found</div>
                                                {allowFieldOfStudySuggestions && (
                                                    <button type="button"
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                            handleOpenSuggestionModal(fieldOfStudySearch, 'field_of_study');
                                                        }}
                                                        className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-xs md:text-sm border-t border-gray-100 text-[#059669] font-medium italic"
                                                    >Suggest / Add "{fieldOfStudySearch}"</button>
                                                )}
                                            </>
                                        ) : null}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Dates */}{/* Dates */}
                        <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Start Date *</label>
                                <div className="relative">
                                    <input
                                        ref={educationStartDateInputRef}
                                        name="start_date"
                                        type="date"
                                        onChange={handleChange}
                                        value={formData.start_date || (initialData as any)?.start_date || (initialData as any)?.startDate || ''}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 pr-10 md:pr-11 2xl:pr-14 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-0"
                                        placeholder="Enter the date"
                                    />
                                    <button
                                        type="button"
                                        onClick={openEducationStartDatePicker}
                                        className="absolute right-2 md:right-3 2xl:right-5 top-1/2 -translate-y-1/2 text-black hover:text-black transition-colors"
                                        aria-label="Open education start date picker"
                                    >
                                        <Calendar className="w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                    </button>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">End Date</label>
                                <div className="relative">
                                    <input
                                        ref={educationEndDateInputRef}
                                        name="end_date"
                                        type="date"
                                        onChange={handleChange}
                                        value={formData.end_date || (initialData as any)?.end_date || (initialData as any)?.endDate || ''}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 pr-10 md:pr-11 2xl:pr-14 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-0"
                                        placeholder="Enter the end date"
                                    />
                                    <button
                                        type="button"
                                        onClick={openEducationEndDatePicker}
                                        className="absolute right-2 md:right-3 2xl:right-5 top-1/2 -translate-y-1/2 text-black hover:text-black transition-colors"
                                        aria-label="Open education end date picker"
                                    >
                                        <Calendar className="w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Location */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Location *</label>
                            <FullAddressInput
                                value={formData.location || ''}
                                onChange={(val) => setFormData(prev => ({ ...prev, location: val }))}
                                placeholder="City, State/Province"
                            />
                        </div>

                        {/* Grade/GPA */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Grade/GPA</label>
                            <input
                                name="gpa"
                                type="text"
                                onChange={handleChange}
                                value={formData.gpa || ''}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="8.0"
                            />
                        </div>

                        {/* Description */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Description</label>
                            <textarea
                                name="description"
                                onChange={handleChange}
                                value={formData.description || ''}
                                rows={6}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl p-2.5 md:p-3 2xl:p-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none min-h-[120px] md:min-h-[160px] 2xl:min-h-[200px]"
                                placeholder="Any additional details about your education."
                            />
                        </div>

                        <SubmitButton />
                    </div>
                );

            case 'projects':
                return (
                    <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                        <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic -mt-1">Share details about your project.</p>

                        {/* Project Title */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Project Title *</label>
                            <div className="relative">
                                <GraduationCap className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    name="title"
                                    type="text"
                                    value={formData.title || ''}
                                    onChange={handleChange}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                    placeholder="Enter your Project Title"
                                />
                            </div>
                        </div>

                        {/* Description */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Description</label>
                            <textarea
                                name="description"
                                value={formData.description || ''}
                                onChange={handleChange}
                                rows={6}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl p-2.5 md:p-3 2xl:p-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none min-h-[120px] md:min-h-[160px] 2xl:min-h-[200px]"
                                placeholder="Add Your Project Description"
                            />
                        </div>

                        {/* Project Technologies / Skills */}
                        <div className="space-y-1.5 md:space-y-2 2xl:space-y-4">
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800">Technologies Used</label>
                            <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium">Search and add skills/technologies used in this project</p>

                            {/* Selected Project Skills */}
                            <div className="flex flex-wrap gap-2 mb-3">
                                {expSelectedSkills.map((skill) => (
                                    <div key={skill.id} className="bg-[#ECFDF5] text-[#059669] px-3 py-1.5 rounded-full flex items-center gap-2 text-xs md:text-sm font-medium border border-[#A7F3D0]">
                                        <span>{skill.name}</span>
                                        <button onClick={() => handleRemoveSkill(skill.id)} className="hover:text-red-500">
                                            <X size={14} />
                                        </button>
                                    </div>
                                ))}
                            </div>

                            <div className="relative" ref={type === 'projects' ? searchRef : null}>
                                <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    type="text"
                                    value={skillSearch}
                                    onChange={(e) => setSkillSearch(e.target.value)}
                                    onFocus={() => setShowResults(true)}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-base text-gray-700 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                    placeholder="Search Technologies (e.g. React, Python)"
                                />

                                {showResults && searchResults.length > 0 && type === 'projects' && (
                                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                                        {searchResults.map((skill) => (
                                            <button
                                                key={skill.id}
                                                onClick={() => handleSelectSkill(skill)}
                                                className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-50 last:border-none text-xs md:text-sm 2xl:text-base transition-colors"
                                            >
                                                {skill.name}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Dates */}
                        <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Start Date *</label>
                                <div className="relative">
                                    <input
                                        name="start_date"
                                        type="date"
                                        value={formData.start_date || formData.startDate || (initialData as any)?.start_date || (initialData as any)?.startDate || ''}
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 pr-10 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-0"
                                        placeholder="Enter start date"
                                    />
                                    <Calendar className="absolute right-2 md:right-3 2xl:right-5 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">End Date</label>
                                <div className="relative">
                                    <input
                                        name="end_date"
                                        type="date"
                                        value={formData.end_date || formData.endDate || (initialData as any)?.end_date || (initialData as any)?.endDate || ''}
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 pr-10 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-0"
                                        placeholder="Enter End Date"
                                    />
                                    <Calendar className="absolute right-2 md:right-3 2xl:right-5 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                </div>
                            </div>
                        </div>

                        {/* Media */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Media</label>
                            <input
                                type="file"
                                ref={mediaInputRef}
                                className="hidden"
                                accept="image/*"
                                onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleMediaUpload(file);
                                }}
                            />
                            <button
                                type="button"
                                onClick={() => mediaInputRef.current?.click()}
                                disabled={isMediaUploading}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2.5 md:py-3 2xl:py-5 px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-400 flex items-center gap-2 hover:bg-gray-50 transition-colors"
                            >
                                <Plus className="text-black w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <span>{isMediaUploading ? 'Uploading...' : 'Add Media file'}</span>
                            </button>

                            {/* Media Preview - Only show if project_url exists AND it's actually an image URL */}
                            {(formData.project_url || formData.projectUrl) &&
                                ((formData.project_url || formData.projectUrl).includes('cloudinary.com') ||
                                    (formData.project_url || formData.projectUrl).match(/\.(jpeg|jpg|gif|png|webp)$/i)) && (
                                    <div className="mt-3 relative group rounded-lg overflow-hidden border border-gray-100 shadow-sm inline-block">
                                        <img
                                            src={formData.project_url || formData.projectUrl}
                                            alt="Preview"
                                            className="h-20 md:h-24 2xl:h-32 w-auto object-cover"
                                            onError={(e) => {
                                                // Hide image if it fails to load
                                                (e.target as HTMLImageElement).style.display = 'none';
                                            }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setFormData(prev => ({ ...prev, project_url: '', projectUrl: '' }))}
                                            className="absolute top-1 right-1 bg-black/50 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            <X size={12} />
                                        </button>
                                    </div>
                                )}
                        </div>

                        <SubmitButton />
                    </div>
                );

            case 'certifications':
                return (
                    <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                        <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic -mt-1">Share details about your yourself.</p>

                        {/* Name */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Certification Name *</label>
                            <input
                                name="name"
                                type="text"
                                onChange={handleChange}
                                value={formData.name || ''}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="Eg: Google Cloud Bootcamp"
                            />
                        </div>

                        {/* Organization */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Issuing Organization *</label>
                            <input
                                name="issuer"
                                type="text"
                                onChange={handleChange}
                                value={formData.issuer || ''}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="Google Cloud"
                            />
                        </div>

                        {/* Dates */}
                        <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Issue Date *</label>
                                <div className="relative">
                                    <input
                                        name="issue_date"
                                        type="date"
                                        onChange={handleChange}
                                        value={formData.issue_date || ''}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 pr-10 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-0"
                                        placeholder="DD - MM - YYYY"
                                    />
                                    <Calendar className="absolute right-2 md:right-3 2xl:right-5 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">End Date</label>
                                <div className="relative">
                                    <input
                                        name="expiry_date"
                                        type="date"
                                        onChange={handleChange}
                                        value={formData.expiry_date || ''}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 pr-10 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-0"
                                        placeholder="DD - MM - YYYY"
                                    />
                                    <Calendar className="absolute right-2 md:right-3 2xl:right-5 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                </div>
                            </div>
                        </div>

                        {/* Credential ID */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Credential ID</label>
                            <input
                                name="credential_id"
                                type="text"
                                onChange={handleChange}
                                value={formData.credential_id || ''}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="Eg: 12345ABC"
                            />
                        </div>

                        {/* Credential URL */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Credential URL</label>
                            <input
                                name="credential_url"
                                type="text"
                                onChange={handleChange}
                                value={formData.credential_url || ''}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="https://"
                            />
                        </div>

                        {/* Media */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Media</label>
                            <input
                                type="file"
                                ref={mediaInputRef}
                                className="hidden"
                                accept="image/*"
                                onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleMediaUpload(file);
                                }}
                            />
                            <button
                                type="button"
                                onClick={() => mediaInputRef.current?.click()}
                                disabled={isMediaUploading}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2.5 md:py-3 2xl:py-5 px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-400 flex items-center gap-2 hover:bg-gray-50 transition-colors"
                            >
                                <Plus className="text-black w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <span>{isMediaUploading ? 'Uploading...' : 'Add Media file'}</span>
                            </button>

                            {/* Media Preview if URL exists and is an image */}
                            {formData.credential_url && (formData.credential_url.match(/\.(jpeg|jpg|gif|png|webp)$/i) || formData.credential_url.includes('cloudinary.com')) && (
                                <div className="mt-3 relative group rounded-lg overflow-hidden border border-gray-100 shadow-sm inline-block">
                                    <img src={formData.credential_url} alt="Preview" className="h-20 md:h-24 2xl:h-32 w-auto object-cover" />
                                    <button
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, credential_url: '' }))}
                                        className="absolute top-1 right-1 bg-black/50 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        <X size={12} />
                                    </button>
                                </div>
                            )}
                        </div>

                        <SubmitButton />
                    </div>
                );

            case 'publications':
                return (
                    <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                        <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic -mt-1">Add your Publication and patent rights</p>

                        <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Type *</label>
                                <select
                                    name="type"
                                    onChange={handleChange}
                                    value={formData.type || ''}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base focus:ring-1 focus:ring-[#059669] focus:outline-none appearance-none bg-white"
                                >
                                    <option value="">Select Type</option>
                                    <option value="publication">publication</option>
                                    <option value="patent">patent</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Title *</label>
                                <input name="title" onChange={handleChange} value={formData.title || ''} type="text" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base focus:ring-1 focus:ring-[#059669] focus:outline-none" placeholder="Publication Title" />
                            </div>
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Authors</label>
                                <input name="authors" onChange={handleChange} value={formData.authors || ''} type="text" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base focus:ring-1 focus:ring-[#059669] focus:outline-none" placeholder="Author names" />
                            </div>

                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Journal</label>
                                <input name="journal" onChange={handleChange} value={formData.journal || ''} type="text" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base focus:ring-1 focus:ring-[#059669] focus:outline-none" placeholder="Journal name" />
                            </div>

                            <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Issue Date</label>
                                    <input name="issue_date" onChange={handleChange} value={formData.issue_date || ''} type="date" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base focus:ring-1 focus:ring-[#059669] focus:outline-none" />
                                </div>
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">URL</label>
                                    <input name="url" onChange={handleChange} value={formData.url || ''} type="url" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base focus:ring-1 focus:ring-[#059669] focus:outline-none" placeholder="https://" />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Volume</label>
                                    <input name="volume" onChange={handleChange} value={formData.volume || ''} type="text" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base focus:ring-1 focus:ring-[#059669] focus:outline-none" placeholder="Volume" />
                                </div>
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Issue</label>
                                    <input name="issue" onChange={handleChange} value={formData.issue || ''} type="text" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-base focus:ring-1 focus:ring-[#059669] focus:outline-none" placeholder="Issue" />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Abstract</label>
                                <textarea name="abstract" onChange={handleChange} value={formData.abstract || ''} className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl p-2.5 md:p-3 2xl:p-5 text-xs md:text-sm 2xl:text-base focus:ring-1 focus:ring-[#059669] focus:outline-none min-h-[80px] md:min-h-[100px] 2xl:min-h-[180px]" placeholder="Brief abstract..."></textarea>
                            </div>
                        </div>
                        <SubmitButton />
                    </div>
                );

            case 'profile':
                return (
                    <div className="space-y-6 md:space-y-8 2xl:space-y-12 pb-6">

                        {/* 1. Basic Information */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 mb-3">
                                <User className="text-[#059669] w-5 h-5 2xl:w-6 2xl:h-6" />
                                <h3 className="text-[#0F172A] font-bold text-lg 2xl:text-lg">Basic Information</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 2xl:gap-10">
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">First Name*</label>
                                    <input
                                        name="first_name"
                                        type="text"
                                        onChange={handleChange}
                                        value={formData.first_name ?? ''}
                                        className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm 2xl:py-4 2xl:px-5 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="Enter your first name"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Last Name*</label>
                                    <input
                                        name="last_name"
                                        type="text"
                                        onChange={handleChange}
                                        value={formData.last_name ?? ''}
                                        className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm 2xl:py-4 2xl:px-5 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="Enter your last name"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 2xl:gap-10">
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Preferred Name (Optional)</label>
                                    <input
                                        name="preferred_name"
                                        type="text"
                                        onChange={handleChange}
                                        value={formData.preferred_name ?? ''}
                                        className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm 2xl:py-4 2xl:px-5 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="How should we call you?"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Pronoun</label>
                                    <select
                                        name="pronoun"
                                        onChange={handleChange}
                                        value={formData.pronoun || ''}
                                        className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm 2xl:py-4 2xl:px-5 2xl:text-base text-gray-500 focus:ring-1 focus:ring-[#059669] focus:outline-none bg-white appearance-none cursor-pointer"
                                    >
                                        <option value="">Select pronoun</option>
                                        <option value="he/him">He/Him</option>
                                        <option value="she/her">She/Her</option>
                                        <option value="they/them">They/Them</option>
                                        <option value="other">Other</option>
                                    </select>
                                </div>
                            </div>

                            {/* Phone Number row */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 2xl:gap-10">
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Phone Number</label>
                                    <div className="phone-input-redesign">
                                        <PhoneInput
                                            country={'us'}
                                            value={(formData.phone_number || '').replace(/^\+/, '')}
                                            onChange={(phone) => setFormData(prev => ({ ...prev, phone_number: phone ? `+${phone}` : '' }))}
                                            containerClass="!w-full"
                                            inputClass="!w-full !rounded-lg !border !border-gray-200 !bg-white !py-2.5 !text-sm !font-medium !placeholder-gray-400 focus:!border-[#059669] focus:!outline-none !h-[42px] 2xl:!h-[58px] !pl-12 2xl:!py-4 2xl:!text-base"
                                            buttonClass="!rounded-l-lg !border-gray-200 !bg-transparent hover:!bg-transparent"
                                            dropdownClass="!shadow-lg !rounded-xl !border-gray-200"
                                            enableSearch={true}
                                            inputProps={{
                                                name: 'phone_number',
                                                autoComplete: 'tel',
                                                id: 'profile-phone-number',
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 2. Professional Details */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 mb-3">
                                <Search className="text-[#059669] w-5 h-5 2xl:w-6 2xl:h-6" />
                                <h3 className="text-[#0F172A] font-bold text-lg 2xl:text-lg">Professional Details</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 2xl:gap-10">
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Current Position</label>
                                    <div className="relative" ref={positionRef}>
                                        <input
                                            name="current_position"
                                            type="text"
                                            autoComplete="off"
                                            onChange={(e) => {
                                                handleChange(e);
                                                setPositionSearch(e.target.value);
                                                setFormData(prev => ({ ...prev, current_position_valid: false }));
                                            }}
                                            onFocus={() => positionSearch.length >= 2 && setShowPositionResults(true)}
                                            onBlur={(e) => {
                                                // Don't clear if user is clicking on a dropdown button
                                                const relatedTarget = e.relatedTarget as HTMLElement;
                                                if (relatedTarget?.closest('.absolute.z-20')) {
                                                    return;
                                                }
                                                setTimeout(() => {
                                                    if (!showSuggestionModal) {
                                                        setFormData(prev => {
                                                            if (!prev.current_position_valid) {
                                                                setPositionSearch('');
                                                                return { ...prev, current_position: '' };
                                                            }
                                                            return prev;
                                                        });
                                                    }
                                                }, 200);
                                            }}
                                            value={formData.current_position ?? ''}
                                            className={`w-full border rounded-lg py-2.5 px-3 text-sm 2xl:py-4 2xl:px-5 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none ${validationErrors.current_position ? 'border-red-400' : 'border-gray-200'}`}
                                            placeholder="e.g. Senior Product Manager"
                                        />
                                        {showPositionResults && (
                                            <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-52 overflow-y-auto">
                                                {isPositionLoading ? (
                                                    <div className="px-4 py-3 text-sm text-gray-500 italic">Loading...</div>
                                                ) : positionResults.length > 0 ? (
                                                    <>
                                                        {positionResults.map((r) => (
                                                            <button
                                                                key={r.id}
                                                                type="button"
                                                                onClick={() => {
                                                                    setFormData(prev => ({ ...prev, current_position: r.name, current_position_valid: true }));
                                                                    setPositionSearch(r.name);
                                                                    setShowPositionResults(false);
                                                                }}
                                                                className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-sm border-b border-gray-50 last:border-none"
                                                            >
                                                                {r.name}
                                                            </button>
                                                        ))}
                                                        {allowJobRoleSuggestions && !positionResults.some(r => r.name.toLowerCase() === positionSearch.toLowerCase()) && (
                                                            <button
                                                                type="button"
                                                                onMouseDown={(e) => {
                                                                    e.preventDefault();
                                                                    handleOpenSuggestionModal(positionSearch, 'current_position');
                                                                }}
                                                                className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-sm border-t border-gray-100 text-[#059669] font-medium italic"
                                                            >
                                                                Suggest / Add "{positionSearch}"
                                                            </button>
                                                        )}
                                                    </>
                                                ) : positionSearch.length >= 2 ? (
                                                    <>
                                                        <div className="px-4 py-3 text-sm text-gray-500 italic border-b border-gray-50">No job role found</div>
                                                        {allowJobRoleSuggestions && (
                                                            <button
                                                                type="button"
                                                                onMouseDown={(e) => {
                                                                    e.preventDefault();
                                                                    handleOpenSuggestionModal(positionSearch, 'current_position');
                                                                }}
                                                                className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-sm border-t border-gray-100 text-[#059669] font-medium italic"
                                                            >
                                                                Suggest / Add "{positionSearch}"
                                                            </button>
                                                        )}
                                                    </>
                                                ) : null}
                                            </div>
                                        )}
                                    </div>
                                    {validationErrors.current_position && <p className="text-red-500 text-xs mt-1">{validationErrors.current_position}</p>}
                                </div>
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Current Company</label>
                                    <div className="relative" ref={companyRef}>
                                        <input
                                            name="current_company"
                                            type="text"
                                            autoComplete="off"
                                            onChange={(e) => {
                                                handleChange(e);
                                                setCompanySearch(e.target.value);
                                            }}
                                            onFocus={() => companySearch.length >= 2 && setShowCompanyResults(true)}
                                            value={formData.current_company ?? ''}
                                            className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm 2xl:py-4 2xl:px-5 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                            placeholder="e.g. Google"
                                        />
                                        {showCompanyResults && companyResults.length > 0 && (
                                            <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-52 overflow-y-auto">
                                                {companyResults.map((r) => (
                                                    <button
                                                        key={r.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setFormData(prev => ({ ...prev, current_company: r.company_name }));
                                                            setCompanySearch(r.company_name);
                                                            setShowCompanyResults(false);
                                                        }}
                                                        className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-sm border-b border-gray-50 last:border-none flex items-center gap-3"
                                                    >
                                                        {r.logo_url ? (
                                                            <img src={r.logo_url} alt="" className="w-8 h-8 object-contain rounded" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                                                        ) : (
                                                            <div className="w-8 h-8 bg-gray-100 rounded flex items-center justify-center text-gray-400 text-xs font-bold">
                                                                {r.company_name[0]?.toUpperCase()}
                                                            </div>
                                                        )}
                                                        <span>{r.company_name}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Start Date</label>
                                    <div className="relative">
                                        <input
                                            ref={currentCompanyStartDateInputRef}
                                            name="current_company_start_date"
                                            type="date"
                                            onChange={handleChange}
                                            value={normalizeDate(
                                                formData.current_company_start_date
                                            ) || ''}
                                            className="w-full border border-gray-200 rounded-lg py-2.5 px-3 pr-10 text-sm 2xl:py-4 2xl:px-5 2xl:pr-12 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-0"
                                            placeholder="Select a date"
                                        />
                                        <button
                                            type="button"
                                            onClick={openCurrentCompanyStartDatePicker}
                                            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-black hover:text-gray-900 transition-colors"
                                            aria-label="Open start date picker"
                                        >
                                            <Calendar className="w-4 h-4 2xl:w-6 2xl:h-6" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 3. Education Qualification */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 mb-3">
                                <GraduationCap className="text-[#059669] w-5 h-5 2xl:w-6 2xl:h-6" />
                                <h3 className="text-[#0F172A] font-bold text-lg 2xl:text-lg">Education Qualification</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 2xl:gap-10">
                                {/* University */}
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">University/College</label>
                                    <div className="relative">
                                        <GraduationCap className="absolute left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 2xl:w-6 2xl:h-6" />
                                        <input
                                            name="university"
                                            type="text"
                                            onChange={handleChange}
                                            value={formData.university || ''}
                                            className="w-full border border-gray-200 rounded-lg py-2.5 px-3 pl-10 2xl:py-4 2xl:px-5 2xl:pl-14 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                            placeholder="Enter your university"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        {/* 4. Location */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 mb-3">
                                <div className="text-[#059669]">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="22" y1="12" x2="18" y2="12"></line><line x1="6" y1="12" x2="2" y2="12"></line><line x1="12" y1="6" x2="12" y2="2"></line><line x1="12" y1="22" x2="12" y2="18"></line></svg>
                                </div>
                                <h3 className="text-[#0F172A] font-bold text-lg 2xl:text-lg">Location</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 2xl:gap-10">
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">City*</label>
                                    <LocationInput
                                        type="city"
                                        value={formData.city || ''}
                                        onChange={(_val, placeObj) => setFormData(prev => ({
                                            ...prev,
                                            city: placeObj?.city || prev.city || '',
                                            state: placeObj?.state ? placeObj.state : prev.state,
                                            country: placeObj?.country ? placeObj.country : prev.country
                                        }))}
                                        placeholder="Search City"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">State*</label>
                                    <LocationInput
                                        type="state"
                                        value={formData.state || ''}
                                        onChange={(_val, placeObj) => setFormData(prev => ({
                                            ...prev,
                                            state: placeObj?.state || prev.state || '',
                                            country: placeObj?.country ? placeObj.country : prev.country
                                        }))}
                                        placeholder="Search State"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Country*</label>
                                    <LocationInput
                                        type="country"
                                        value={formData.country || ''}
                                        onChange={(_val, placeObj) => setFormData(prev => ({
                                            ...prev,
                                            country: placeObj?.country || prev.country || ''
                                        }))}
                                        placeholder="Search Country"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 5. Open to Work for */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 mb-3">
                                <span className="text-[#059669]">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
                                </span>
                                <h3 className="text-[#0F172A] font-bold text-lg 2xl:text-lg">open to Work for</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 2xl:gap-10">
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Currently Active on</label>
                                    <select
                                        name="currently_active_on"
                                        onChange={handleChange}
                                        value={formData.currently_active_on ?? ''}
                                        className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm 2xl:py-4 2xl:px-5 2xl:text-base text-gray-500 focus:ring-1 focus:ring-[#059669] focus:outline-none bg-white appearance-none cursor-pointer"
                                    >
                                        <option value="">Choose your Active part</option>
                                        <option value="Immediate">Immediate Joiner</option>
                                        <option value="Notice Period">Serving Notice Period</option>
                                        <option value="Exploratory">Casually Exploring</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* 6. Portfolio */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 mb-3">
                                <span className="text-[#059669]">
                                    {/* Link Icon */}
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
                                </span>
                                <h3 className="text-[#0F172A] font-bold text-lg 2xl:text-lg">Portfolio or Personal Website</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 2xl:gap-10">
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Enter Website Link</label>
                                    <input
                                        name="website_url"
                                        type="text"
                                        onChange={handleChange}
                                        value={formData.website_url ?? ''}
                                        className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm 2xl:py-4 2xl:px-5 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="https://www.behance.net"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm 2xl:text-base font-medium text-gray-700 mb-1.5 2xl:mb-3">Link Text</label>
                                    <input
                                        name="website_label"
                                        type="text"
                                        onChange={handleChange}
                                        value={formData.website_label ?? ''}
                                        className="w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm 2xl:py-4 2xl:px-5 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="Enter your Text"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 pt-4 sm:pt-6 2xl:pt-8 border-t border-gray-50 mt-4">
                            <button
                                type="button"
                                onClick={handleCancel}
                                className="px-6 py-2.5 2xl:px-10 2xl:py-4 rounded-lg 2xl:rounded-xl font-medium text-gray-500 hover:text-gray-700 transition-all border border-gray-200 text-sm 2xl:text-base"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmit}
                                disabled={isSubmitting}
                                className="flex items-center gap-2 bg-[#059669] text-white px-6 py-2.5 2xl:px-10 2xl:py-4 rounded-lg 2xl:rounded-xl font-bold text-sm 2xl:text-base hover:bg-[#047857] transition-all shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isSubmitting && (
                                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                                )}
                                {isSubmitting ? 'Saving...' : submitButtonText}
                            </button>
                        </div>
                    </div>
                );

            case 'social-links':
                return (
                    <div className="space-y-4 md:space-y-6 2xl:space-y-10">
                        <div className="space-y-4 md:space-y-6">
                            {/* GitHub URL */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">GitHub URL</label>
                                <input
                                    name="github_url"
                                    onChange={handleChange}
                                    value={formData.github_url || ''}
                                    type="url"
                                    className="w-full border border-gray-200 rounded-lg md:rounded-xl py-2 md:py-3 2xl:py-4 px-3 md:px-4 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                    placeholder="https://github.com/username"
                                />
                            </div>

                            {/* LinkedIn URL */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">LinkedIn URL</label>
                                <input
                                    name="linkedin_url"
                                    onChange={handleChange}
                                    value={formData.linkedin_url || ''}
                                    type="url"
                                    className="w-full border border-gray-200 rounded-lg md:rounded-xl py-2 md:py-3 2xl:py-4 px-3 md:px-4 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                    placeholder="https://linkedin.com/in/username"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 pt-4 md:pt-6 2xl:pt-8 border-t border-gray-200">
                            <button
                                type="button"
                                onClick={handleCancel}
                                className="px-6 py-2.5 2xl:px-10 2xl:py-4 rounded-lg 2xl:rounded-xl font-medium text-gray-500 hover:text-gray-700 transition-all border border-gray-200 text-sm 2xl:text-base"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmit}
                                disabled={isSubmitting}
                                className="flex items-center gap-2 bg-[#059669] text-white px-6 py-2.5 2xl:px-10 2xl:py-4 rounded-lg 2xl:rounded-xl font-bold text-sm 2xl:text-base hover:bg-[#047857] transition-all shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isSubmitting && (
                                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                                )}
                                {isSubmitting ? 'Saving...' : submitButtonText}
                            </button>
                        </div>
                    </div>
                );

            case 'work-authorization':
                return (
                    <div className="space-y-4 md:space-y-6 2xl:space-y-10">
                        <div className="space-y-4 md:space-y-6">
                            {/* Work Auth Type */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Authorization Type *</label>
                                {isLoadingAuthTypes ? (
                                    <div className="w-full border border-gray-200 rounded-lg md:rounded-xl py-6 px-3 flex items-center justify-center bg-white">
                                        <div className="flex items-center gap-2 text-xs md:text-sm 2xl:text-base text-gray-600">
                                            <span className="w-4 h-4 border-2 border-gray-300 border-t-[#059669] rounded-full animate-spin shrink-0" />
                                            <span>Loading authorization types...</span>
                                        </div>
                                    </div>
                                ) : workAuthorizationTypes.length > 0 ? (
                                    <div className="border border-gray-200 rounded-lg md:rounded-xl p-3 md:p-4 2xl:p-5 bg-white max-h-52 overflow-y-auto space-y-2">
                                        {workAuthorizationTypes.map((authType: any) => {
                                            const authTypeId = Number(authType.id);
                                            const checked = formData.wa_type_id === authTypeId;

                                            return (
                                                <label key={authTypeId} className="flex items-center gap-2 text-xs md:text-sm 2xl:text-base text-gray-800 cursor-pointer hover:bg-gray-50 p-2 rounded-lg transition-colors">
                                                    <input
                                                        type="radio"
                                                        name="wa_type_id"
                                                        checked={checked}
                                                        onChange={() => {
                                                            setFormData(prev => ({ ...prev, wa_type_id: authTypeId }));
                                                            setSelectedWaTypeIds([authTypeId]);
                                                        }}
                                                        className="w-4 h-4 text-[#059669] border-gray-300 focus:ring-[#059669]"
                                                    />
                                                    <span>{authType.name}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="w-full border border-gray-200 rounded-lg md:rounded-xl py-3 px-3 text-xs md:text-sm 2xl:text-base text-amber-700 bg-amber-50">
                                        Authorization types are unavailable. Refresh the page and try again.
                                    </div>
                                )}
                                {validationErrors.wa_type_id && (
                                    <p className="text-red-600 text-xs mt-1">{validationErrors.wa_type_id}</p>
                                )}
                            </div>

                            {/* Custom Type Name - Show only when "Other" is selected */}
                            {(() => {
                                const selectedType = workAuthorizationTypes.find((t: any) => Number(t.id) === Number(formData.wa_type_id));
                                const isOtherSelected = selectedType && selectedType.name && selectedType.name.toLowerCase().includes('other');

                                if (!isOtherSelected) return null;

                                return (
                                    <div>
                                        <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">
                                            Specify Visa/Authorization Type *
                                        </label>
                                        <input
                                            name="custom_type_name"
                                            onChange={handleChange}
                                            value={formData.custom_type_name || ''}
                                            type="text"
                                            placeholder="e.g., H1B, L1, O1, etc."
                                            className="w-full border border-gray-200 rounded-lg md:rounded-xl py-2 md:py-3 2xl:py-4 px-3 md:px-4 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                        />
                                        {validationErrors.custom_type_name && (
                                            <p className="text-red-600 text-xs mt-1">{validationErrors.custom_type_name}</p>
                                        )}
                                    </div>
                                );
                            })()}

                            {/* Start Date */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Start Date</label>
                                <input
                                    name="start_date"
                                    onChange={handleChange}
                                    value={formData.start_date || ''}
                                    type="date"
                                    className="w-full border border-gray-200 rounded-lg md:rounded-xl py-2 md:py-3 2xl:py-4 px-3 md:px-4 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                />
                                {validationErrors.start_date && (
                                    <p className="text-red-600 text-xs mt-1">{validationErrors.start_date}</p>
                                )}
                            </div>

                            {/* End Date */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">End Date</label>
                                <input
                                    name="end_date"
                                    onChange={handleChange}
                                    value={formData.end_date || ''}
                                    type="date"
                                    className="w-full border border-gray-200 rounded-lg md:rounded-xl py-2 md:py-3 2xl:py-4 px-3 md:px-4 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                />
                                {validationErrors.end_date && (
                                    <p className="text-red-600 text-xs mt-1">{validationErrors.end_date}</p>
                                )}
                            </div>

                            {/* Source */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-base font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Source/Notes</label>
                                <select
                                    name="source"
                                    onChange={handleChange}
                                    value={formData.source || ''}
                                    className="w-full border border-gray-200 rounded-lg md:rounded-xl py-2 md:py-3 2xl:py-4 px-3 md:px-4 2xl:px-5 text-xs md:text-sm 2xl:text-base text-gray-800 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none bg-white"
                                >
                                    <option value="">Select Status / Notes</option>
                                    <option value="Applied">Applied</option>
                                    <option value="Pending">Pending</option>
                                    <option value="Approved">Approved</option>
                                    <option value="Rejected">Rejected</option>
                                    {/* Render custom value if it exists but isn't one of the standard options */}
                                    {formData.source && !['Applied', 'Pending', 'Approved', 'Rejected'].includes(formData.source) && (
                                        <option value={formData.source}>{formData.source}</option>
                                    )}
                                </select>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 pt-4 md:pt-6 2xl:pt-8 border-t border-gray-200">
                            <button
                                type="button"
                                onClick={handleCancel}
                                className="px-6 py-2.5 2xl:px-10 2xl:py-4 rounded-lg 2xl:rounded-xl font-medium text-gray-500 hover:text-gray-700 transition-all border border-gray-200 text-sm 2xl:text-base"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmit}
                                disabled={isSubmitting}
                                className="flex items-center gap-2 bg-[#059669] text-white px-6 py-2.5 2xl:px-10 2xl:py-4 rounded-lg 2xl:rounded-xl font-bold text-sm 2xl:text-base hover:bg-[#047857] transition-all shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isSubmitting && (
                                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                                )}
                                {isSubmitting ? 'Saving...' : submitButtonText}
                            </button>
                        </div>
                    </div>
                );

            default:
                return (
                    <p className="text-gray-500">Form for {type} is under construction.</p>
                );
        }
    };

    return (
        <div className="pt-2 2xl:pt-4 font-jakarta">
            {renderFields()}
            
            {/* Suggestion Modal */}
            {showSuggestionModal && (
                <SuggestMasterDataModal
                    isOpen={showSuggestionModal}
                    onClose={() => setShowSuggestionModal(false)}
                    tableName={
                        suggestionContext === 'degree' ? 'degrees' :
                        suggestionContext === 'field_of_study' ? 'fields-of-study' :
                        suggestionContext === 'skills' ? 'skills' :
                        'job-roles'
                    }
                    suggestedName={suggestionValue}
                    onSubmitSuccess={handleSuggestionSuccess}
                />
            )}
        </div>
    );
}
