
import { useState, useEffect, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import ProfileForm from '../../components/job-seeker/profile/ProfileForm';
import ProfileProgressBar from '../../components/job-seeker/profile/ProfileProgressBar';
import { generateResumePdf } from '../../services/resumePdfService';
import logo from '../../assets/CareerPanda-final-logo.png';
import { Plus, GraduationCap, User, X, MapPin, FileText, Download, ChevronRight, Sparkles, ExternalLink, CalendarDays, Camera, Loader2, Upload, Trash2 } from 'lucide-react';
import { FiEdit } from "react-icons/fi";
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { fetchUserProfile, setProfile } from '../../store/slices/profile/userSlice';
import { fetchExperiences } from '../../store/slices/profile/experienceSlice';
import { fetchEducations } from '../../store/slices/profile/educationSlice';
import { fetchCertifications, uploadCertificationPDF, deleteCertificationPDF } from '../../store/slices/profile/certificationSlice';
import { fetchPublications } from '../../store/slices/profile/publicationSlice';
import type { RootState, AppDispatch } from '../../store';
import { resumeBuilderApi } from './resume-builder/api/resumeBuilderApi';
import { useToast } from '../../context/ToastContext';
import { formatUtcToLocal } from '../../lib/dateTime';
import { uploadProjectPDF, deleteProjectPDF } from '../../store/slices/profile/projectSlice';

const RAW_API = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const RESUME_API = RAW_API.endsWith('/api') ? RAW_API : `${RAW_API.replace(/\/$/, '')}/api`;
const MIN_PROFILE_COMPLETION_FOR_DOWNLOAD = 90;

const formatDisplayDate = (dateObj: Date) => {
    if (Number.isNaN(dateObj.getTime())) return 'Invalid Date';
    // If it's exactly Jan 2nd, display ONLY the year. This prevents showing "Jan 2025" when the user only provided "2025".
    // We use Jan 2nd as the sentinel for "Year Only", so legitimate "Jan 1st" (or "Jan 2025") remains visible!
    if (dateObj.getUTCMonth() === 0 && dateObj.getUTCDate() === 2) {
        return dateObj.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric' });
    }
    return dateObj.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', year: 'numeric' });
};



// --- INTERNAL COMPONENTS ---

/**
 * Renders a description string as a bulleted list.
 * Splits on \n, strips existing bullet chars (•, -, *, ●, ○, ▪, ▸),
 * and renders each non-empty line with a consistent bullet style.
 * If the description has only one line (no bullets), renders as plain text.
 */
function BulletDescription({
    text,
    className = '',
    clampClass = '',
}: {
    text: string;
    className?: string;
    clampClass?: string;
}) {
    if (!text) return null;

    return (
        <div className={`whitespace-pre-wrap ${className} ${clampClass}`}>
            {text}
        </div>
    );
}

// 1. MODAL COMPONENT
interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: ReactNode;
}

function Modal({ isOpen, onClose, title, children }: ModalProps) {
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            {/* Modal Content */}
            <div className="relative bg-white rounded-2xl w-full max-w-2xl 2xl:max-w-4xl shadow-2xl transform transition-all scale-100 opacity-100 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="flex items-center justify-between p-4 md:p-6 2xl:p-8 border-b border-gray-100">
                    <h3 className="text-base md:text-lg font-bold text-gray-900">{title}</h3>
                    <button
                        onClick={onClose}
                        className="p-2 2xl:p-2.5 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors"
                    >
                        <X size={20} className="2xl:w-6 2xl:h-6" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-4 md:p-6 2xl:p-8 overflow-y-auto">
                    {children}
                </div>
            </div>
        </div>
    );
}

// 2. PROFILE HEADER COMPONENT
interface ProfileHeaderProps {
    profile: any; // User type ideally
    onEditProfile: () => void;
    onAvatarUpload: (file: File) => Promise<void>;
    isAvatarUploading: boolean;
}

function ProfileHeader({
    profile,
    onEditProfile,
    onAvatarUpload,
    isAvatarUploading,
}: ProfileHeaderProps) {
    const [companyLogo, setCompanyLogo] = useState<string | null>(null);
    const avatarInputRef = useRef<HTMLInputElement>(null);

    const triggerAvatarPicker = () => {
        if (isAvatarUploading) return;
        avatarInputRef.current?.click();
    };

    const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        try {
            await onAvatarUpload(file);
        } finally {
            event.target.value = '';
        }
    };

    // Derived data - now using snake_case to match API response (User type)
    const firstName = profile?.first_name || "";
    const lastName = profile?.last_name || "";
    const preferredName = profile?.preferred_name || "";

    // Profile info section should ALWAYS show firstName + lastName (never preferred name)
    const fullName = (firstName && lastName) ? `${firstName} ${lastName}`.trim() : (firstName || lastName || profile?.name || "");

    const currentPosition = profile?.current_position || "";
    const currentCompany = profile?.current_company || "";

    // Build tagline based on available data - matching Figma design
    let tagline = "";
    if (currentPosition && currentCompany) {
        tagline = `${currentPosition} at ${currentCompany}`;
        // Add industry or additional context if available
        if (profile?.industry) {
            tagline += ` | ${profile.industry}`;
        }
    } else if (currentPosition) {
        tagline = currentPosition;
    } else if (currentCompany) {
        tagline = `Working at ${currentCompany}`;
    } else {
        tagline = "Ready to start your career journey";
    }

    const rawLocation = profile?.location || (profile as any)?.location;
    const locationFromParts = [profile?.city, profile?.state, profile?.country]
        .filter(Boolean)
        .join(', ');
    const location = rawLocation || locationFromParts || "Add your location";
    const websiteUrl = profile?.websiteUrl || (profile as any)?.website_url;
    const websiteLabel = profile?.websiteLabel || (profile as any)?.website_label || "Portfolio";

    // "Open to Remote" - could be a field in future, for now show if user is actively looking
    const activeStatus = profile?.currentlyActiveOn || (profile as any)?.currently_active_on;
    const isOpenToRemote = !!activeStatus; // Show "Open to Remote" if user has active status set

    // University data
    const university = profile?.university;

    // Fetch company logo when currentCompany changes
    useEffect(() => {
        if (!currentCompany) {
            setCompanyLogo(null);
            return;
        }

        const fetchCompanyLogo = async () => {
            try {
                const res = await axios.get(`${RESUME_API}/companies/suggest/names?q=${encodeURIComponent(currentCompany)}`);
                const companies = res.data?.data || [];
                const match = companies.find((c: any) => c.company_name === currentCompany);
                if (match?.logo_url) {
                    setCompanyLogo(match.logo_url);
                } else {
                    setCompanyLogo(null);
                }
            } catch {
                setCompanyLogo(null);
            }
        };

        fetchCompanyLogo();
    }, [currentCompany]);

    // EMPTY STATE LOGIC
    // Header is considered "empty" if taglines/location are defaults and no avatar/job info is present
    const isDefaultTagline = tagline === "Ready to start your career journey";
    const isDefaultLocation = location === "Add your location";
    const hasJobInfo = !!(currentPosition || currentCompany);
    const hasAvatar = !!profile?.avatar;

    const isEmptyState = isDefaultTagline && isDefaultLocation && !hasJobInfo && !hasAvatar;

    if (isEmptyState) {
        return (
            <div className="w-full">
                <div className="w-full bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 p-2">
                    {/* Banner + Avatar overlapping boundary like Figma */}
                    <div className="relative rounded-xl overflow-visible">
                        <div className="w-full h-40 md:h-48 rounded-xl" style={{ background: 'linear-gradient(85.47deg, #EEFFFA 1.27%, #CDFFEF 50.34%, rgba(208, 255, 241, 0.53) 99.42%)' }} />
                        {/* Avatar on left, centered on the boundary between banner and bottom */}
                        <div className="absolute bottom-0 left-8 md:left-12 translate-y-1/2 z-20">
                            <div
                                className="group relative w-28 h-28 md:w-36 md:h-36 rounded-full border-[6px] border-white bg-[#E6FFFA] flex items-center justify-center text-[#059669] shadow-sm cursor-pointer overflow-hidden"
                                onClick={triggerAvatarPicker}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        triggerAvatarPicker();
                                    }
                                }}
                                aria-label="Upload profile avatar"
                            >
                                <User size={48} className="md:w-16 md:h-16" />
                                {isAvatarUploading ? (
                                    <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                                        <Loader2 className="w-7 h-7 text-white animate-spin" />
                                    </div>
                                ) : (
                                    <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <Camera className="w-6 h-6 text-white" />
                                    </div>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    triggerAvatarPicker();
                                }}
                                className="absolute bottom-1 right-1 md:bottom-2 md:right-2 w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#059669] text-white flex items-center justify-center shadow-md hover:bg-[#047857] transition-colors"
                                aria-label="Choose profile image"
                            >
                                <Camera className="w-4 h-4 md:w-5 md:h-5" />
                            </button>
                            <input
                                ref={avatarInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleAvatarChange}
                            />
                        </div>
                    </div>

                    <div className="px-8 md:px-12 pt-20 md:pt-24 pb-6 flex items-center justify-between">
                        <h4 className="text-xl md:text-3xl xl:text-4xl font-bold text-[#0F1729]">{fullName || "Your Name"}</h4>
                        <button
                            onClick={onEditProfile}
                            className="flex items-center gap-2 px-4 py-2 rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors text-sm md:text-base font-medium"
                        >
                            <span>Add your Profile</span>
                            <Plus size={18} className="text-[#059669]" />
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full">
            {/* Main Profile Card */}
            <div className="w-full bg-white rounded-2xl shadow-sm border border-gray-100 mb-6">

                {/* Banner */}
                <div className="w-full h-40 md:h-48 relative rounded-t-2xl overflow-hidden" style={{ background: 'linear-gradient(85.47deg, #EEFFFA 1.27%, #CDFFEF 50.34%, rgba(208, 255, 241, 0.53) 99.42%)' }}>
                    {/* Panda character — covers full banner */}
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770870998/Gemini_Generated_Image_rkqod0rkqod0rkqo_1_a2gdkh.png"
                        alt="Career Panda"
                        className="absolute inset-0 w-full h-full object-cover z-10"
                    />
                    {/* Logo — top left */}
                    <div className="absolute top-3 left-4 md:left-6 z-20">
                        <img src={logo} alt="CareerPanda" className="h-7 md:h-9 object-contain" />
                    </div>
                    {/* Headline — slightly left of center */}
                    <div className="absolute inset-0 flex items-center justify-center z-20 pr-[20%] md:pr-[25%]">
                        <p className="text-lg sm:text-xl md:text-3xl leading-snug font-extrabold" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            Always choose the path<br />
                            that's <span className="text-[#059669]">right for you....</span>
                        </p>
                    </div>
                </div>

                {/* Avatar — sits between banner and content, left aligned */}
                <div className="relative h-8">
                    <div className="absolute left-4 sm:left-8 md:left-12 -top-16 z-30">
                        <div
                            className="group relative w-32 h-32 md:w-36 md:h-36 rounded-full border-[5px] border-white bg-white shadow-xl overflow-hidden cursor-pointer"
                            onClick={triggerAvatarPicker}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    triggerAvatarPicker();
                                }
                            }}
                            aria-label="Upload profile avatar"
                        >
                            {profile?.avatar ? (
                                <img src={profile.avatar} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full bg-[#E2E8F0] flex items-center justify-center text-gray-400">
                                    <User size={64} />
                                </div>
                            )}
                            {isAvatarUploading ? (
                                <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                                    <Loader2 className="w-8 h-8 text-white animate-spin" />
                                </div>
                            ) : (
                                <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Camera className="w-8 h-8 text-white" />
                                </div>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                triggerAvatarPicker();
                            }}
                            className="absolute bottom-1 right-1 md:bottom-2 md:right-2 w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#059669] text-white flex items-center justify-center shadow-md hover:bg-[#047857] transition-colors"
                            aria-label="Choose profile image"
                        >
                            <Camera className="w-4 h-4 md:w-5 md:h-5" />
                        </button>
                        <input
                            ref={avatarInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleAvatarChange}
                        />
                    </div>
                </div>

                {/* Profile Info Section */}
                <div className="px-4 pb-6 md:px-7 md:pb-8 relative">

                    {/* Controls (Top Right) */}
                    <div className="flex justify-end pt-2 mb-2">
                        <button
                            onClick={onEditProfile}
                            className="p-2 hover:bg-gray-100 rounded-full text-[#059669] hover:text-[#047857] transition-colors border border-gray-200 bg-white shadow-sm"
                        >
                            <FiEdit size={18} />
                        </button>
                    </div>

                    {/* Main Content Grid */}
                    <div className="mt-5 md:mt-9 grid grid-cols-1 md:grid-cols-3 gap-4">

                        {/* Left: User Details (2 cols wide) */}
                        <div className="md:col-span-2 space-y-3">
                            <div>
                                <h4 className="text-base md:text-xl font-bold text-[#0F1729] mb-0.5">{fullName}</h4>
                                <p className="text-gray-500 font-jakarta font-medium text-xs md:text-sm mb-2">{tagline}</p>

                                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 mb-1">
                                    <div className="flex items-center gap-1">
                                        <MapPin size={16} className="text-blue-600" />
                                        <span>{location}</span>
                                    </div>
                                </div>

                                {websiteUrl && (
                                    <div className="flex items-center gap-1.5 text-xs text-gray-600 mb-2">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
                                        <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 transition-colors">{websiteLabel}</a>
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
                                    </div>
                                )}
                            </div>

                            {/* Tags/Badges */}
                            <div className="flex flex-wrap gap-2 mt-2">
                                {isOpenToRemote && (
                                    <div className="flex items-center gap-1.5 bg-[#059669] text-white px-3 py-1 rounded-lg text-xs font-medium font-jakarta">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v18h-6M10 17l5-5-5-5M13.8 12H3" /></svg>
                                        <span>Open to Remote</span>
                                    </div>
                                )}
                                {activeStatus && (
                                    <div className="flex items-center gap-1.5 bg-[#3B82F6] text-white px-3 py-1 rounded-lg text-xs font-medium font-jakarta">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
                                        <span>{activeStatus}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right: Quick Stats/Info */}
                        <div className="flex flex-col justify-center space-y-4 border-l-0 pl-0 md:border-l md:border-gray-100 md:pl-8 mt-4 md:mt-0">
                            {/* Company */}
                            {currentCompany && (
                                <div className="flex items-start gap-3">
                                    <div className="w-10 h-10 rounded bg-white border border-gray-100 flex items-center justify-center p-1.5 shrink-0 shadow-sm">
                                        {companyLogo ? (
                                            <img
                                                src={companyLogo}
                                                alt={currentCompany}
                                                className="w-full h-full object-contain"
                                                onError={(e) => {
                                                    (e.target as HTMLImageElement).style.display = 'none';
                                                    setCompanyLogo(null);
                                                }}
                                            />
                                        ) : (
                                            <div className="w-full h-full bg-[#EA4335] rounded flex items-center justify-center text-white font-black text-lg">
                                                {currentCompany[0]?.toUpperCase()}
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-gray-900 text-sm font-jakarta">{currentPosition || "Employee"}</h4>
                                        <p className="text-xs text-gray-500 font-jakarta">at {currentCompany}</p>
                                    </div>
                                </div>
                            )}

                            {/* Education */}
                            {university && (
                                <div className="flex items-start gap-3">
                                    <div className="w-10 h-10 rounded bg-white border border-gray-100 flex items-center justify-center p-1.5 shrink-0 shadow-sm">
                                        <GraduationCap className="text-red-500 w-6 h-6" />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-gray-900 text-sm font-jakarta">{university}</h4>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                </div>


            </div>
        </div>
    );
}




// 3. PROFILE SECTION COMPONENT (Kept as is)
interface ProfileSectionProps {
    title: string;
    illustration?: string;
    description?: string;
    buttonText?: string;
    onAddClick?: () => void;
    isEmpty?: boolean;
    children?: ReactNode;
    action?: ReactNode;
    className?: string;
}

function ProfileSection({
    title,
    illustration,
    description,
    buttonText,
    onAddClick,
    isEmpty,
    children,
    action,
    className = ""
}: ProfileSectionProps) {
    const isExperienceSection = title.trim().toLowerCase() === 'experience';

    // Determine if we should show the standard empty state
    // If isEmpty is explicitly true, OR if we have an illustration but no children, treat as empty state
    const showStandardEmpty = (isEmpty === true) || (!!illustration && !children);

    return (
        /* The OUTERMOST container */
        <div className={`w-full mb-3 md:mb-5 lg:mb-6 xl:mb-6 2xl:mb-8 rounded-lg md:rounded-xl lg:rounded-xl xl:rounded-xl 2xl:rounded-2xl p-3 md:p-3 lg:p-4 xl:p-4 2xl:p-6 border border-[#E2E8F0] shadow-sm ${showStandardEmpty ? 'bg-[#F0FDF4]' : 'bg-white'} ${className}`}>

            {/* Section Header */}
            <div className="flex justify-between items-center mb-2 md:mb-3 xl:mb-4 2xl:mb-4">
                <h2 className="text-base md:text-lg lg:text-xl xl:text-xl font-bold text-[#0F1729] pl-1 md:pl-2 xl:pl-2 2xl:pl-3">{title}</h2>
                {action ? action : (onAddClick && (
                    <button
                        onClick={onAddClick}
                        className="bg-white rounded-full p-1.5 md:p-2 shadow-sm border border-gray-100 text-[#059669] hover:bg-gray-50 transition-colors flex items-center justify-center"
                        style={{ width: '32px', height: '32px' }}
                    >
                        <Plus strokeWidth={3} size={20} />
                    </button>
                ))}
            </div>

            {/* Main Content Area */}
            {showStandardEmpty && illustration && description && buttonText ? (
                /* Empty State - Inner White Container Pattern */
                <div className="bg-white rounded-lg shadow-sm border border-transparent p-3 md:p-4 lg:p-5 flex flex-col items-center justify-center text-center w-full">
                    {/* The Illustration */}
                    <div className="relative w-16 h-16 md:w-32 md:h-32 lg:w-40 lg:h-40 xl:w-48 xl:h-48 2xl:w-48 2xl:h-48 mb-2 md:mb-3 lg:mb-4 xl:mb-5 2xl:mb-6 transiton-all">
                        <img
                            src={illustration}
                            alt={title}
                            className="w-full h-full object-contain"
                        />
                    </div>

                    {isExperienceSection && (
                        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                            <CalendarDays size={13} />
                            <span>Experience Timeline</span>
                        </div>
                    )}

                    <p className="text-[#1E293B] text-sm md:text-base lg:text-lg mb-3 md:mb-4 lg:mb-5 max-w-[200px] md:max-w-md lg:max-w-lg leading-relaxed transition-all" style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 500 }}>
                        {description}
                    </p>

                    {/* The Action Button */}
                    <button
                        onClick={onAddClick}
                        className="group flex items-center gap-2 md:gap-3 bg-[#334155] hover:bg-black text-white px-4 py-2 md:px-5 md:py-2.5 lg:px-6 lg:py-3 rounded-lg md:rounded-xl font-semibold text-xs md:text-sm lg:text-base transition-all duration-300 shadow-md transform hover:-translate-y-0.5"
                    >
                        <span>{buttonText}</span>
                        <Plus size={14} className="md:w-[18px] md:h-[18px] lg:w-5 lg:h-5 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6" />
                    </button>
                </div>
            ) : (
                /* Filled State / Children */
                <div className="bg-white rounded-xl p-4">
                    {children}
                </div>
            )}
        </div>
    );
}


// --- MAIN PAGE COMPONENT ---

// Cloudinary Image Constants
const IMAGES = {
    experience: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770199540/experience_k9ucnd.png",
    projects: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770199540/projects_uv6k5o.png",
    education: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770199541/education_eswozi.png",
    certifications: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770199545/certificates_nh4lof.png",
    publications: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770199541/publications_itbmus.png",
};

export default function ProfilePage() {
    const [expandedExperienceIds, setExpandedExperienceIds] = useState<Record<number, boolean>>({});
    const [experienceOverflowIds, setExperienceOverflowIds] = useState<Record<number, boolean>>({});
    const [expandedProjectIds, setExpandedProjectIds] = useState<Record<number, boolean>>({});
    const [projectOverflowIds, setProjectOverflowIds] = useState<Record<number, boolean>>({});
    const experienceDescRefs = useRef<Record<number, HTMLParagraphElement | null>>({});
    const projectDescRefs = useRef<Record<number, HTMLParagraphElement | null>>({});

    // PDF upload state management
    const [uploadingProjectPdfId, setUploadingProjectPdfId] = useState<number | null>(null);
    const [uploadingCertificationPdfId, setUploadingCertificationPdfId] = useState<number | null>(null);
    const [downloadingProjectPdfId, setDownloadingProjectPdfId] = useState<number | null>(null);
    const [downloadingCertificationPdfId, setDownloadingCertificationPdfId] = useState<number | null>(null);
    const projectPdfInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
    const certificationPdfInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

    const dispatch = useDispatch<AppDispatch>();
    const { profile, status, error } = useSelector((state: RootState) => state.user);
    const { experiences } = useSelector((state: RootState) => state.experiences);
    const { educations } = useSelector((state: RootState) => state.educations);
    const { projects } = useSelector((state: RootState) => state.projects);
    const { certifications } = useSelector((state: RootState) => state.certifications);
    const { publications } = useSelector((state: RootState) => state.publications);

    useEffect(() => {
        const measureOverflow = () => {
            const nextExperience: Record<number, boolean> = {};
            const nextProjects: Record<number, boolean> = {};

            experiences?.forEach((exp) => {
                if (!exp.id) return;
                const el = experienceDescRefs.current[exp.id];
                if (!el) return;
                const style = window.getComputedStyle(el);
                const lineHeight = Number.parseFloat(style.lineHeight || '0');
                const maxHeight = lineHeight * 3 + 1;
                nextExperience[exp.id] = el.scrollHeight > maxHeight;
            });

            projects?.forEach((project) => {
                if (!project.id) return;
                const el = projectDescRefs.current[project.id];
                if (!el) return;
                const style = window.getComputedStyle(el);
                const lineHeight = Number.parseFloat(style.lineHeight || '0');
                const maxHeight = lineHeight * 3 + 1;
                nextProjects[project.id] = el.scrollHeight > maxHeight;
            });

            setExperienceOverflowIds(nextExperience);
            setProjectOverflowIds(nextProjects);
        };

        const rafId = window.requestAnimationFrame(measureOverflow);
        window.addEventListener('resize', measureOverflow);
        return () => {
            window.cancelAnimationFrame(rafId);
            window.removeEventListener('resize', measureOverflow);
        };
    }, [experiences, projects]);
    const isLoading = status === 'loading' && !profile;
    const { getToken, isSignedIn } = useAuth();
    const { showToast } = useToast();
    const [activeModal, setActiveModal] = useState<string | null>(null);
    const [defaultResume, setDefaultResume] = useState<any>(null);
    const navigate = useNavigate();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const [isCreatingResume, setIsCreatingResume] = useState(false);
    const [resumeAutoCreated, setResumeAutoCreated] = useState(false);
    const [uploadedResumes, setUploadedResumes] = useState<any[]>([]);
    const [systemPlaceholderResume, setSystemPlaceholderResume] = useState<any>(null);
    const [resumesLoaded, setResumesLoaded] = useState(false);
    const [settingDefaultId, setSettingDefaultId] = useState<number | null>(null);
    const [isDownloadingResume, setIsDownloadingResume] = useState(false);
    const [workAuthorizations, setWorkAuthorizations] = useState<any[]>([]);
    const [isAvatarUploading, setIsAvatarUploading] = useState(false);

    // Lazy loading state
    const [experiencesLoaded, setExperiencesLoaded] = useState(false);
    const [educationsLoaded, setEducationsLoaded] = useState(false);
    const [certificationsLoaded, setCertificationsLoaded] = useState(false);
    const [publicationsLoaded, setPublicationsLoaded] = useState(false);
    const [projectsLoaded, setProjectsLoaded] = useState(false);
    const [workAuthLoaded, setWorkAuthLoaded] = useState(false);

    const getAuthToken = async () => {
        const templateToken = await getToken();
        if (templateToken) return templateToken;
        return getToken();
    };

    const loadWorkAuthorizations = async (token: string) => {
        try {
            const response = await axios.get(`${RESUME_API}/profile/work-authorizations`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const rows = Array.isArray(response.data) ? response.data : [];
            setWorkAuthorizations(rows);
            setWorkAuthLoaded(true);
        } catch {
            setWorkAuthorizations([]);
            setWorkAuthLoaded(true);
        }
    };

    // Lazy loading functions
    const lazyLoadExperiences = async () => {
        if (experiencesLoaded) return;
        const token = await getAuthToken();
        if (token) {
            await dispatch(fetchExperiences(token));
            setExperiencesLoaded(true);
        }
    };

    const lazyLoadEducations = async () => {
        if (educationsLoaded) return;
        const token = await getAuthToken();
        if (token) {
            await dispatch(fetchEducations(token));
            setEducationsLoaded(true);
        }
    };

    const lazyLoadCertifications = async () => {
        if (certificationsLoaded) return;
        const token = await getAuthToken();
        if (token) {
            await dispatch(fetchCertifications(token));
            setCertificationsLoaded(true);
        }
    };

    const lazyLoadPublications = async () => {
        if (publicationsLoaded) return;
        const token = await getAuthToken();
        if (token) {
            await dispatch(fetchPublications(token));
            setPublicationsLoaded(true);
        }
    };

    const lazyLoadProjects = async () => {
        if (projectsLoaded) return;
        const token = await getAuthToken();
        if (token) {
            const { fetchProjects } = await import('../../store/slices/profile/projectSlice');
            await dispatch(fetchProjects(token));
            setProjectsLoaded(true);
        }
    };

    const lazyLoadWorkAuth = async () => {
        if (workAuthLoaded) return;
        const token = await getAuthToken();
        if (token) {
            await loadWorkAuthorizations(token);
        }
    };

    const handleAvatarUpload = async (file: File) => {
        if (!file.type.startsWith('image/')) {
            showToast('Please upload a valid image file.', 'error');
            return;
        }

        const maxSize = 12 * 1024 * 1024;
        if (file.size > maxSize) {
            showToast('Image must be under 12MB.', 'error');
            return;
        }

        try {
            setIsAvatarUploading(true);
            const token = await getAuthToken();
            if (!token) {
                showToast('Authentication required to upload profile image.', 'error');
                return;
            }

            const formData = new FormData();
            formData.append('file', file);

            const response = await axios.post(`${RESUME_API}/profile/upload-avatar`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const avatarUrl = response.data?.avatarUrl as string | undefined;
            if (!avatarUrl) {
                throw new Error('Avatar URL was not returned from server');
            }

            if (profile?.id) {
                dispatch(setProfile({ id: profile.id, avatar: avatarUrl }));
            } else {
                dispatch(fetchUserProfile({ token }));
            }

            showToast('Profile image updated successfully.', 'success');
        } catch (error) {
            console.error('Profile avatar upload failed:', error);
            showToast('Failed to upload profile image. Please try again.', 'error');
        } finally {
            setIsAvatarUploading(false);
        }
    };

    // Download resume as PDF
    const resolveDownloadTemplateId = async (token: string): Promise<number | null> => {
        const profileTemplateView = profile as ({ default_resume_template_id?: number | null; defaultResumeTemplateId?: number | null } | null);
        const profileDefaultTemplateId = Number(profileTemplateView?.default_resume_template_id || profileTemplateView?.defaultResumeTemplateId || 0);
        if (profileDefaultTemplateId > 0) {
            return profileDefaultTemplateId;
        }

        try {
            const defaultTemplateRes = await resumeBuilderApi.fetchDefaultTemplate(token);
            const defaultTemplateId = Number(defaultTemplateRes.data?.data?.default_resume_template_id || 0);
            if (defaultTemplateId > 0) {
                return defaultTemplateId;
            }
        } catch {
            // Fall through to first template fallback.
        }

        const templatesRes = await resumeBuilderApi.fetchTemplates(token);
        const templates = templatesRes.data?.data || [];
        const firstTemplateId = Number(templates[0]?.id || 0);
        if (firstTemplateId <= 0) {
            return null;
        }

        try {
            await resumeBuilderApi.setDefaultTemplate(firstTemplateId, token);
            dispatch(fetchUserProfile({ token }));
        } catch {
            // Even if persisting default fails, continue download with selected first template.
        }

        return firstTemplateId;
    };

    const handleDownloadResume = async () => {
        try {
            const isSystemDefaultResume =
                String(defaultResume?.resume_origin || '').toLowerCase() === 'system_placeholder' ||
                (!defaultResume?.resume_origin && !defaultResume?.is_manual && !defaultResume?.file_name &&
                    String(defaultResume?.headline || '').trim().toLowerCase() === 'my resume');

            if (isSystemDefaultResume && completionPercent < MIN_PROFILE_COMPLETION_FOR_DOWNLOAD) {
                alert(`Complete your profile to ${MIN_PROFILE_COMPLETION_FOR_DOWNLOAD}% to download resume.`);
                return;
            }

            // If the default resume is an uploaded PDF (has a pdf_path), download the original PDF directly.
            const originalPdfUrl = (defaultResume as any)?.pdf_path || (defaultResume as any)?.pdf_url || (defaultResume as any)?.file_url || (defaultResume as any)?.fileUrl;
            if (originalPdfUrl) {
                let downloadUrl = originalPdfUrl;
                
                // If it's a cloudinary URL, append fl_attachment to force download instead of viewing
                if (downloadUrl.includes('cloudinary.com') && downloadUrl.includes('/upload/') && !downloadUrl.includes('fl_attachment')) {
                    downloadUrl = downloadUrl.replace('/upload/', '/upload/fl_attachment/');
                }

                // Create a temporary anchor element to trigger the download silently
                const link = document.createElement('a');
                link.href = downloadUrl;
                link.download = defaultResume.file_name || 'Resume.pdf';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                return;
            }

            setIsDownloadingResume(true);

            const token = await getAuthToken();
            if (!token) {
                throw new Error('Authentication required');
            }

            // If it's a generated/saved resume from the builder, download the proper PDF via the backend API
            if (!isSystemDefaultResume && defaultResume?.id) {
                const response = await resumeBuilderApi.downloadPDF(
                    defaultResume.id, 
                    token, 
                    (defaultResume as any)?.font, 
                    (defaultResume as any)?.section_order, 
                    (defaultResume as any)?.hidden_sections
                );
                
                const blob = response.data as Blob;
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                
                let filename = defaultResume.file_name || defaultResume.headline || 'Resume.pdf';
                if (!filename.toLowerCase().endsWith('.pdf')) {
                    filename += '.pdf';
                }
                
                link.download = filename;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.URL.revokeObjectURL(url);
                
                setIsDownloadingResume(false);
                return;
            }

            // Lazy load all data if not already loaded (for system placeholder download)
            await Promise.all([
                lazyLoadExperiences(),
                lazyLoadEducations(),
                lazyLoadProjects(),
                lazyLoadCertifications()
            ]);

            // Ensure all data is loaded
            if (!profile || !experiences || !educations || !projects || !certifications) {
                throw new Error('Profile data not fully loaded');
            }

            const templateId = (defaultResume as any)?.template_id || await resolveDownloadTemplateId(token);

            const resumeProfile = {
                ...profile,
                first_name: (defaultResume as any)?.first_name || profile?.first_name,
                last_name: (defaultResume as any)?.last_name || profile?.last_name,
                city: (defaultResume as any)?.city || profile?.city,
                contact_number: (defaultResume as any)?.mobile_no || profile?.contact_number,
                phone_number: (defaultResume as any)?.mobile_no || profile?.contact_number,
                linkedin_url: (defaultResume as any)?.linkedin_url || profile?.linkedin_url,
                github_url: (defaultResume as any)?.github_url || profile?.github_url,
                website_url: (defaultResume as any)?.website_url || profile?.website_url,
                about: (defaultResume as any)?.about || profile?.about,
            };

            // Generate and download PDF
            await generateResumePdf({
                profile: resumeProfile,
                experiences: (defaultResume as any)?.experiences?.length ? (defaultResume as any).experiences : experiences || [],
                educations: (defaultResume as any)?.educations?.length ? (defaultResume as any).educations : educations || [],
                projects: (defaultResume as any)?.projects?.length ? (defaultResume as any).projects : projects || [],
                certifications: (defaultResume as any)?.certifications?.length ? (defaultResume as any).certifications : certifications || [],
                skills: (defaultResume as any)?.profile_skills?.length ? (defaultResume as any).profile_skills : profileSkills || [],
            }, {
                token,
                templateId,
            });
        } catch (error) {
            console.error('Resume download failed:', error);
            alert('Failed to download resume. Please try again.');
        } finally {
            setIsDownloadingResume(false);
        }
    };

    const aboutText = profile?.about || '';
    const profileResumes = ((profile as any)?.resumes || []) as any[];
    const placeholderProfileResume = profileResumes.find((resume: any) => resume?.resume_origin === 'system_placeholder') || systemPlaceholderResume || null;
    const activeProfileResume = profileResumes.find((resume: any) => resume?.is_default) || placeholderProfileResume;
    const activeResumeOrigin = String(activeProfileResume?.resume_origin || '').toLowerCase();
    const looksLikeSystemGeneratedDefault = !activeResumeOrigin
        && !activeProfileResume?.is_manual
        && !activeProfileResume?.file_name
        && String(activeProfileResume?.headline || '').trim().toLowerCase() === 'my resume'
        && String(activeProfileResume?.status || '').trim().toLowerCase() === 'draft'
        && Number(activeProfileResume?.completeness_percent || 0) === 0;
    const shouldPrioritizeDefaultResumeAbout =
        activeResumeOrigin === 'system_placeholder'
        || activeResumeOrigin === 'system_generated'
        || looksLikeSystemGeneratedDefault;
    const displayAboutText = shouldPrioritizeDefaultResumeAbout
        ? (activeProfileResume?.about || aboutText || placeholderProfileResume?.about || '')
        : (aboutText || activeProfileResume?.about || placeholderProfileResume?.about || '');

    const profileSkills = (activeProfileResume?.profile_skills && activeProfileResume.profile_skills.length > 0)
        ? activeProfileResume.profile_skills
        : (placeholderProfileResume?.profile_skills || []);
    const hasAboutData = Boolean((displayAboutText || '').trim()) || profileSkills.length > 0;

    useEffect(() => {
        const loadData = async () => {
            if (isSignedIn) {
                const token = await getAuthToken();
                if (token) {
                    // Load all user profile data
                    dispatch(fetchUserProfile({ token }));
                    lazyLoadExperiences();
                    lazyLoadEducations();
                    lazyLoadProjects();
                    lazyLoadCertifications();
                    lazyLoadPublications();
                    lazyLoadWorkAuth();
                }
            }
        };
        loadData();
    }, [dispatch, isSignedIn, getToken]);

    // -- Completeness calculation (mirrors ProfileProgressBar logic) ----------
    const computeCompleteness = () => {
        let pts = 0;

        // 1. Basic Info (20%) - Use snake_case (API response format)
        const hasFirstName = profile?.first_name && String(profile.first_name).trim().length > 0;
        const hasLastName = profile?.last_name && String(profile.last_name).trim().length > 0;
        const hasLocation = (profile?.city && String(profile.city).trim().length > 0) ||
            (profile?.country && String(profile.country).trim().length > 0);

        if (hasFirstName && hasLastName && hasLocation) pts += 20;
        else if (hasFirstName || hasLastName) pts += 10;

        // 2. About (10%)
        if (profile?.about && (profile.about as string).trim().length > 0) pts += 10;

        // 3-7. Core sections
        if (Array.isArray(experiences) && experiences.length > 0) pts += 12;
        if (Array.isArray(educations) && educations.length > 0) pts += 12;
        if (Array.isArray(profileSkills) && profileSkills.length > 0) pts += 8;
        if (Array.isArray(projects) && projects.length > 0) pts += 12;
        if (Array.isArray(certifications) && certifications.length > 0) pts += 12;

        // 8. Social Links (7%)
        const hasGithub = Boolean(String(profile?.github_url || profile?.githubUrl || '').trim());
        const hasLinkedin = Boolean(String(profile?.linkedin_url || profile?.linkedinUrl || '').trim());
        const hasWebsite = Boolean(String(profile?.website_url || profile?.websiteUrl || '').trim());
        if (hasGithub || hasLinkedin || hasWebsite) pts += 7;

        // 9. Work Authorization (7%)
        if (Array.isArray(workAuthorizations) && workAuthorizations.length > 0) pts += 7;

        // Publications intentionally excluded
        return Math.min(pts, 100);
    };
    const completionPercent = computeCompleteness();

    const isSystemGeneratedResume = (resume: any): boolean => {
        const origin = String(resume?.resume_origin || '').toLowerCase();
        if (origin === 'system_placeholder' || origin === 'system_generated') {
            return true;
        }

        // Fallback for environments where resume_origin is not returned yet.
        const headline = String(resume?.headline || '').trim().toLowerCase();
        const status = String(resume?.status || '').trim().toLowerCase();
        const completeness = Number(resume?.completeness_percent || 0);
        const hasManualFile = Boolean(resume?.is_manual) || Boolean(resume?.file_name);

        return !origin
            && !hasManualFile
            && headline === 'my resume'
            && status === 'draft'
            && completeness === 0;
    };

    // -- Load default resume + platform resumes ------------------------------
    const refreshResumes = async () => {
        const token = await getAuthToken();
        if (!token) return;
        try {
            const res = await resumeBuilderApi.fetchUserResumes(token);
            const resumes: any[] = res.data?.data || [];

            const def = resumes.find((r: any) => r.is_default) || null;
            const placeholder = resumes.find((r: any) => isSystemGeneratedResume(r)) || null;
            setDefaultResume(def);
            setSystemPlaceholderResume(placeholder);
            const selectableResumes = resumes.filter((r: any) => {
                if (r.is_manual) return false;
                if (r.is_default) return false;
                if (isSystemGeneratedResume(r)) return false;
                return true;
            });
            setUploadedResumes(selectableResumes);
        } catch { /* silent */ }
        finally {
            setResumesLoaded(true);
        }
    };

    useEffect(() => {
        if (!isLoading) {
            setResumesLoaded(false);
            refreshResumes();
        }
    }, [isLoading, isSignedIn]);


    // -- Set a resume as default -----------------------------------------------
    const handleSetDefault = async (resumeId: number) => {
        setSettingDefaultId(resumeId);
        try {
            const token = await getAuthToken();
            if (!token) return;

            console.log('[ProfilePage][EducationDebug] setDefault:start', { resumeId });

            await resumeBuilderApi.setDefaultResume(resumeId, token);
            await refreshResumes();
            showToast('Default resume updated successfully.', 'success');

            console.log('[ProfilePage][EducationDebug] setDefault:dispatch-refresh', {
                resumeId,
                educationFetchResumeId: resumeId,
            });

            // Re-fetch profile so the left-side form reflects the new default resume data
            dispatch(fetchUserProfile({ token }));
            dispatch(fetchExperiences(token));
            dispatch(fetchEducations({ token, resumeId }));
            dispatch(fetchCertifications(token));
            dispatch(fetchPublications(token));
            const { fetchProjects } = await import('../../store/slices/profile/projectSlice');
            dispatch(fetchProjects(token));
        } catch (error) {
            const rawMessage = (error as any)?.response?.data?.message || (error as any)?.message || 'Failed to set default resume.';
            const message = /system-generated|system generated|complet/i.test(String(rawMessage))
                ? 'Resume should be completed at least 90% before setting it as default.'
                : rawMessage;
            console.error('[ProfilePage][EducationDebug] setDefault:error', {
                resumeId,
                message: (error as any)?.response?.data || (error as any)?.message || 'unknown error',
            });
            showToast(message, 'error');
        } finally {
            setSettingDefaultId(null);
        }
    };

    useEffect(() => {
        const snapshot = (educations || []).map((edu: any) => ({
            id: edu.id,
            schoolName: edu.schoolName || edu.school_name || null,
            startDate: edu.startDate || edu.start_date || null,
            endDate: edu.endDate || edu.end_date || null,
        }));

        console.log('[ProfilePage][EducationDebug] education-state-updated', {
            defaultResumeId: defaultResume?.id || null,
            count: snapshot.length,
            items: snapshot,
        });
    }, [educations, defaultResume?.id]);

    // -- Auto-create default resume when profile hits 100% -------------------
    useEffect(() => {
        if (completionPercent < 100) return;
        if (!resumesLoaded) return;
        if (defaultResume || isCreatingResume || resumeAutoCreated) return;
        if (uploadedResumes.length > 0) return;
        if (!profile?.first_name) return;
        const autoCreate = async () => {
            setIsCreatingResume(true);
            try {
                const token = await getAuthToken();
                if (!token) return;
                const res = await resumeBuilderApi.createResume(
                    { headline: `${profile.first_name}${profile.last_name ? ' ' + profile.last_name : ''}'s Resume`, is_manual: false } as any,
                    token
                );
                const newResume = res.data?.data;
                if (newResume?.id) {
                    await resumeBuilderApi.setDefaultResume(newResume.id, token);
                    await refreshResumes();
                    dispatch(fetchUserProfile({ token }));
                }
                setResumeAutoCreated(true);
            } catch { /* silent */ } finally {
                setIsCreatingResume(false);
            }
        };
        autoCreate();
    }, [completionPercent, defaultResume, profile, resumesLoaded, uploadedResumes.length]);

    const sidebarSelectableResumes = (() => {
        const base = [...uploadedResumes];

        if (
            systemPlaceholderResume
            && (!defaultResume || defaultResume.id !== systemPlaceholderResume.id)
            && !base.some((resume) => resume.id === systemPlaceholderResume.id)
        ) {
            base.unshift(systemPlaceholderResume);
        }

        return base;
    })();

    const isSystemDefaultResume = isSystemGeneratedResume(defaultResume);

    // Derived Data
    // Toast & Navigation

    const [editingItem, setEditingItem] = useState<any>(null);

    const displayProfileData = {
        ...profile,
        first_name: (defaultResume || systemPlaceholderResume)?.first_name || profile?.first_name,
        last_name: (defaultResume || systemPlaceholderResume)?.last_name || profile?.last_name,
        city: (defaultResume || systemPlaceholderResume)?.city || profile?.city,
        contact_number: (defaultResume || systemPlaceholderResume)?.mobile_no || profile?.contact_number,
        phone_number: (defaultResume || systemPlaceholderResume)?.mobile_no || profile?.contact_number,
        linkedin_url: (defaultResume || systemPlaceholderResume)?.linkedin_url || profile?.linkedin_url,
        github_url: (defaultResume || systemPlaceholderResume)?.github_url || profile?.github_url,
        website_url: (defaultResume || systemPlaceholderResume)?.website_url || profile?.website_url,
        about: (defaultResume || systemPlaceholderResume)?.about || profile?.about,
        university: (educations && educations.length > 0) ? educations[0].school_name || educations[0].schoolName : profile?.university,
    };

    const handleOpenModal = (section: string, item: any = null) => {
        // Lazy load data before opening modal
        if (section === 'experience') {
            lazyLoadExperiences();
        } else if (section === 'education') {
            lazyLoadEducations();
        } else if (section === 'certifications') {
            lazyLoadCertifications();
        } else if (section === 'publications') {
            lazyLoadPublications();
        } else if (section === 'projects') {
            lazyLoadProjects();
        } else if (section === 'work-authorization') {
            lazyLoadWorkAuth();
        }

        if (section === 'about') {
            // Ensure about + skills are populated from resume data
            setEditingItem({
                ...displayProfileData,
                about: displayAboutText,
                profile_skills: profileSkills,
            });
        } else if (section === 'profile') {
            // Pass the current profile data from Redux to the form
            setEditingItem(displayProfileData);
        } else if (section === 'social-links') {
            // Pass social links data from profile
            setEditingItem({
                github_url: displayProfileData?.github_url || displayProfileData?.githubUrl || '',
                linkedin_url: displayProfileData?.linkedin_url || displayProfileData?.linkedinUrl || '',
                website_url: displayProfileData?.website_url || '',
                website_label: displayProfileData?.website_label || 'Portfolio',
            });
        } else if (section === 'work-authorization' && item) {
            setEditingItem({
                ...item,
                start_date: item.start_date,
                end_date: item.end_date,
            });
        } else if (section === 'experience' && item) {
            setEditingItem({
                ...item,
                role: item.title,
                company: item.companyName || item.company_name,
                startDate: item.startDate || item.start_date,
                endDate: item.endDate || item.end_date,
                isCurrent: item.isCurrent !== undefined ? item.isCurrent : item.is_current
            });
        } else if (section === 'education' && item) {
            setEditingItem({
                ...item,
                schoolName: item.schoolName || item.school_name,
                fieldOfStudy: item.fieldOfStudy || item.field_of_study,
                startDate: item.startDate || item.start_date,
                endDate: item.endDate || item.end_date,
            });
        } else if (section === 'projects' && item) {
            setEditingItem({
                ...item,
                projectUrl: item.projectUrl || item.project_url,
                startDate: item.startDate || item.start_date,
                endDate: item.endDate || item.end_date,
            });
        } else {
            setEditingItem(item);
        }
        setActiveModal(section);
    };

    const handleCloseModal = async (shouldRefresh = false) => {
        const section = activeModal;
        setEditingItem(null);
        setActiveModal(null);

        if (!shouldRefresh) {
            return;
        }

        const token = await getAuthToken();
        if (!token) {
            return;
        }

        // Only refresh the specific section that was edited
        if (section === 'experience') {
            setExperiencesLoaded(false);
            await lazyLoadExperiences();
        } else if (section === 'education') {
            setEducationsLoaded(false);
            await lazyLoadEducations();
        } else if (section === 'certifications') {
            setCertificationsLoaded(false);
            await lazyLoadCertifications();
        } else if (section === 'publications') {
            setPublicationsLoaded(false);
            await lazyLoadPublications();
        } else if (section === 'projects') {
            setProjectsLoaded(false);
            await lazyLoadProjects();
        } else if (section === 'work-authorization') {
            setWorkAuthLoaded(false);
            await lazyLoadWorkAuth();
        }

        // Always refresh user profile for completion calculations
        dispatch(fetchUserProfile({ token }));
    };

    // PDF Management Handlers for Projects
    const handleProjectPdfUpload = async (projectId: number, file: File) => {
        setUploadingProjectPdfId(projectId);
        try {
            const token = await getAuthToken();
            if (!token) {
                showToast('Authentication required', 'error');
                return;
            }

            // Send file directly to backend (backend handles Cloudinary upload)
            await dispatch(uploadProjectPDF({ token, id: projectId, file })).unwrap();

            showToast('PDF uploaded successfully', 'success');
        } catch (error: any) {
            console.error('Project PDF upload failed:', error);
            const message = error.message || 'Failed to upload PDF. Please try again.';
            showToast(message, 'error');
        } finally {
            setUploadingProjectPdfId(null);
        }
    };

    const handleProjectPdfDownload = async (projectId: number, pdfUrl: string, projectTitle: string) => {
        setDownloadingProjectPdfId(projectId);
        try {
            const response = await fetch(pdfUrl);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${projectTitle.replace(/[^a-z0-9]/gi, '_')}_project.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            showToast('PDF downloaded successfully', 'success');
        } catch (error) {
            console.error('Project PDF download failed:', error);
            showToast('Failed to download PDF', 'error');
        } finally {
            setDownloadingProjectPdfId(null);
        }
    };

    const handleProjectPdfDelete = async (projectId: number) => {
        const confirmed = window.confirm('Are you sure you want to delete this PDF?');
        if (!confirmed) return;

        try {
            const token = await getAuthToken();
            if (!token) {
                showToast('Authentication required', 'error');
                return;
            }

            await dispatch(deleteProjectPDF({ token, id: projectId })).unwrap();
            showToast('PDF deleted successfully', 'success');
        } catch (error: any) {
            console.error('Project PDF delete failed:', error);
            const message = error.message || 'Failed to delete PDF. Please try again.';
            showToast(message, 'error');
        }
    };

    // PDF Management Handlers for Certifications
    const handleCertificationPdfUpload = async (certificationId: number, file: File) => {
        setUploadingCertificationPdfId(certificationId);
        try {
            const token = await getAuthToken();
            if (!token) {
                showToast('Authentication required', 'error');
                return;
            }

            // Send file directly to backend (backend handles Cloudinary upload)
            await dispatch(uploadCertificationPDF({ token, id: certificationId, file })).unwrap();

            showToast('PDF uploaded successfully', 'success');
        } catch (error: any) {
            console.error('Certification PDF upload failed:', error);
            const message = error.message || 'Failed to upload PDF. Please try again.';
            showToast(message, 'error');
        } finally {
            setUploadingCertificationPdfId(null);
        }
    };

    const handleCertificationPdfDownload = async (certificationId: number, pdfUrl: string, certName: string) => {
        setDownloadingCertificationPdfId(certificationId);
        try {
            const response = await fetch(pdfUrl);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${certName.replace(/[^a-z0-9]/gi, '_')}_certification.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            showToast('PDF downloaded successfully', 'success');
        } catch (error) {
            console.error('Certification PDF download failed:', error);
            showToast('Failed to download PDF', 'error');
        } finally {
            setDownloadingCertificationPdfId(null);
        }
    };

    const handleCertificationPdfDelete = async (certificationId: number) => {
        const confirmed = window.confirm('Are you sure you want to delete this PDF?');
        if (!confirmed) return;

        try {
            const token = await getAuthToken();
            if (!token) {
                showToast('Authentication required', 'error');
                return;
            }

            await dispatch(deleteCertificationPDF({ token, id: certificationId })).unwrap();
            showToast('PDF deleted successfully', 'success');
        } catch (error: any) {
            console.error('Certification PDF delete failed:', error);
            const message = error.message || 'Failed to delete PDF. Please try again.';
            showToast(message, 'error');
        }
    };

    return (
        <div className="min-h-screen bg-[#fcfbf7] font-jakarta">
            <DashboardNavbar />

            {/* Profile Completion Progress Bar */}
            {!isLoading && !error && (
                <ProfileProgressBar
                    userData={profile}
                    experiences={experiences}
                    educations={educations}
                    projects={projects}
                    certifications={certifications}
                    skills={profileSkills}
                    workAuthorizations={workAuthorizations}
                />
            )}

            <div className="max-w-7xl 2xl:max-w-[2000px] mx-auto px-4 md:px-8 py-8">
                {isLoading ? (
                    <div className="flex justify-center py-20">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#059669]"></div>
                    </div>
                ) : error ? (
                    <div className="text-center py-20 text-red-500 bg-white rounded-xl shadow-sm border border-red-100 p-8">
                        <p className="text-lg font-bold mb-2">Error loading profile</p>
                        <p>{error}</p>
                        <button
                            onClick={() => window.location.reload()}
                            className="mt-4 px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857] transition-colors"
                        >
                            Retry
                        </button>
                    </div>
                ) : (
                    <>
                        {/* Two-Column layout: Left sections + Right sidebar */}
                        <div className="flex flex-col lg:flex-row gap-6 xl:gap-8 items-start">

                            {/* -- LEFT COLUMN ------------------------------------ */}
                            <div className="flex-1 min-w-0 space-y-6">
                                <ProfileHeader
                                    profile={displayProfileData}
                                    onEditProfile={() => handleOpenModal('profile')}
                                    onAvatarUpload={handleAvatarUpload}
                                    isAvatarUploading={isAvatarUploading}
                                />

                                {/* About Section */}
                                <ProfileSection
                                    title="About"
                                    action={
                                        <button
                                            onClick={() => handleOpenModal('about')}
                                            className="p-2 hover:bg-gray-100 rounded-full text-[#059669] hover:text-[#047857] transition-colors border border-transparent hover:border-gray-200"
                                            aria-label={hasAboutData ? 'Edit about' : 'Add about'}
                                        >
                                            {hasAboutData ? <FiEdit size={18} /> : <Plus strokeWidth={3} size={18} />}
                                        </button>
                                    }
                                >
                                    {hasAboutData ? (
                                        <div className="space-y-4">
                                            {displayAboutText && (
                                                <p className="text-gray-700 font-jakarta font-medium text-[15px] md:text-base lg:text-lg leading-[1.5] whitespace-pre-line">
                                                    {displayAboutText}
                                                </p>
                                            )}

                                            {profileSkills.length > 0 && (
                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-2">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-5 h-5 2xl:w-7 2xl:h-7 flex items-center justify-center">
                                                            <img
                                                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771074026/Frame_yu3yts.png"
                                                                alt="Skill Icon"
                                                                className="w-full h-full object-contain"
                                                            />
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-1">
                                                            {profileSkills.map((ps: any, index: number) => (
                                                                <span key={ps.skill_id} className="text-[#3B82F6] text-[10px] md:text-xs lg:text-sm font-medium">
                                                                    {ps.skill?.name}{index < profileSkills.length - 1 ? ',' : ''}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center py-8 text-center border-2 border-dashed border-gray-100 rounded-xl bg-gray-50/50">
                                            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm mb-3">
                                                <User size={24} className="text-gray-400" />
                                            </div>
                                            <h3 className="font-bold text-gray-900 mb-1">No about info added yet</h3>
                                            <p className="text-sm text-gray-500 max-w-xs mb-4">Add a summary to tell recruiters about yourself.</p>
                                            <button onClick={() => handleOpenModal('about')} className="text-[#059669] font-bold text-sm hover:underline">
                                                Add About
                                            </button>
                                        </div>
                                    )}
                                </ProfileSection>

                                {/* Portfolio & Social Links Section */}
                                <ProfileSection
                                    title="Portfolio & Social Link"
                                    action={
                                        <button
                                            onClick={() => handleOpenModal('social-links')}
                                            className="p-2 hover:bg-gray-100 rounded-full text-[#059669] hover:text-[#047857] transition-colors border border-transparent hover:border-gray-200"
                                            aria-label="Edit social links"
                                        >
                                            <FiEdit size={18} />
                                        </button>
                                    }
                                >
                                    <div className="space-y-3">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <p className="text-[11px] uppercase tracking-wide text-gray-500 font-semibold mb-1">GitHub URL</p>
                                                {(() => {
                                                    const githubUrl = displayProfileData?.github_url || displayProfileData?.githubUrl || '';
                                                    return (
                                                        <div
                                                            className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-gray-50 flex items-center gap-2 text-sm text-gray-700"
                                                        >
                                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400 shrink-0"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path></svg>
                                                            <span className="truncate">{githubUrl || 'No Github URL'}</span>
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                            <div>
                                                <p className="text-[11px] uppercase tracking-wide text-gray-500 font-semibold mb-1">LinkedIn URL</p>
                                                {(() => {
                                                    const linkedinUrl = displayProfileData?.linkedin_url || displayProfileData?.linkedinUrl || '';
                                                    return (
                                                        <div
                                                            className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-gray-50 flex items-center gap-2 text-sm text-gray-700"
                                                        >
                                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400 shrink-0"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path><rect x="2" y="9" width="4" height="12"></rect><circle cx="4" cy="4" r="2"></circle></svg>
                                                            <span className="truncate">{linkedinUrl || 'No LinkedIn URL'}</span>
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                    </div>
                                </ProfileSection>

                                {/* Work Authorization Section */}
                                <ProfileSection
                                    title="Work Authorization"
                                    action={
                                        workAuthorizations && workAuthorizations.length > 0 ? null : (
                                            <button
                                                onClick={() => handleOpenModal('work-authorization')}
                                                className="p-2 hover:bg-gray-100 rounded-full text-[#059669] hover:text-[#047857] transition-colors border border-transparent hover:border-gray-200"
                                                aria-label="Add work authorization"
                                            >
                                                <Plus strokeWidth={3} size={18} />
                                            </button>
                                        )
                                    }
                                >
                                    {workAuthorizations.length > 0 ? (
                                        <div className="space-y-3">
                                            {workAuthorizations.map((auth: any, index: number) => (
                                                <div key={auth.id || index} className="relative flex items-start gap-3 p-3 rounded-lg bg-gray-50 border border-gray-200">
                                                    <button
                                                        onClick={() => handleOpenModal('work-authorization', auth)}
                                                        className="absolute top-2 right-2 p-1.5 text-[#059669] hover:bg-green-50 rounded-full transition-colors border border-transparent hover:border-green-100"
                                                        aria-label="Edit work authorization"
                                                    >
                                                        <FiEdit className="w-3.5 h-3.5" />
                                                    </button>
                                                    <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#059669]bg-opacity-10 flex-shrink-0 mt-0.5">
                                                        <svg className="w-5 h-5 text-[#059669]" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path d="M9 12l2 2 4-4M7 20H5a2 2 0 01-2-2V5a2 2 0 012-2h6.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                        </svg>
                                                    </div>
                                                    <div className="flex-1">
                                                        <h4 className="font-bold text-gray-900 text-sm">{auth.type_name || 'Work Authorization'}</h4>
                                                        {auth.start_date && (
                                                            <p className="text-xs text-gray-600 mt-1">
                                                                <span className="font-semibold">Duration:</span> {formatDisplayDate(new Date(auth.start_date))}
                                                                {auth.end_date ? ` - ${formatDisplayDate(new Date(auth.end_date))}` : ' - Present'}
                                                            </p>
                                                        )}
                                                        {auth.source && (
                                                            <p className="text-xs text-gray-600 mt-1">
                                                                <span className="font-semibold">Source:</span> {auth.source}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center py-6 text-center border-2 border-dashed border-gray-100 rounded-xl bg-gray-50">
                                            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-2">
                                                <MapPin size={18} className="text-gray-400" />
                                            </div>
                                            <h3 className="font-bold text-gray-900 mb-1 text-sm">No work authorization added yet</h3>
                                            <p className="text-xs text-gray-500 mb-3">Add your work authorization status to help employers understand your eligibility.</p>
                                            <button onClick={() => handleOpenModal('work-authorization')} className="text-[#059669] font-bold text-xs hover:underline">
                                                Add Work Authorization
                                            </button>
                                        </div>
                                    )}
                                </ProfileSection>

                                {experiences && experiences.length > 0 ? (
                                    <div className="bg-[#F0FDF4] rounded-2xl p-6 md:p-8 2xl:p-12 shadow-sm border border-[#E2E8F0]">
                                        <div className="flex items-center justify-between mb-6 md:mb-8">
                                            <h3 className="text-base md:text-lg lg:text-xl xl:text-xl font-bold text-[#0F1729]">Experience</h3>
                                            <button
                                                onClick={() => handleOpenModal('experience')}
                                                className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-white border border-gray-100 shadow-sm flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-colors"
                                                aria-label="Add experience"
                                            >
                                                <Plus strokeWidth={3} size={20} />
                                            </button>
                                        </div>
                                        <div className="space-y-3">
                                            {experiences.map((exp: any) => {
                                                // Calculate duration
                                                const startDateRaw = exp.startDate || exp.start_date;
                                                const endDateRaw = exp.endDate || exp.end_date;
                                                const isCurrent = exp.isCurrent !== undefined ? exp.isCurrent : exp.is_current;

                                                if (!startDateRaw) return null;

                                                const startDate = new Date(startDateRaw);
                                                const endDate = isCurrent ? new Date() : new Date(endDateRaw!);
                                                const isSentinelDate = startDate.getFullYear() === 2020 && startDate.getMonth() === 0 && startDate.getDate() === 1;
                                                const diffMonths = (endDate.getFullYear() - startDate.getFullYear()) * 12 +
                                                    (endDate.getMonth() - startDate.getMonth());
                                                const years = Math.floor(diffMonths / 12);
                                                const months = diffMonths % 12;
                                                const duration = years > 0
                                                    ? `${years} year${years > 1 ? 's' : ''} ${months > 0 ? `${months} month${months > 1 ? 's' : ''}` : ''}`
                                                    : `${months} month${months > 1 ? 's' : ''}`;

                                                return (
                                                    <div key={exp.id} className="bg-white rounded-lg shadow-sm border border-transparent p-3 md:p-4 lg:p-5 xl:p-5 2xl:p-6 relative group">
                                                        <button
                                                            onClick={() => handleOpenModal('experience', exp)}
                                                            className="absolute top-4 right-4 p-2 text-[#059669] hover:bg-green-50 rounded-full transition-colors border border-transparent hover:border-green-100"
                                                            aria-label="Edit experience"
                                                        >
                                                            <FiEdit className="w-4 h-4" />
                                                        </button>
                                                        {/* Company Name, Job Title */}
                                                        <h4 className="text-sm md:text-base lg:text-lg font-bold text-[#0F1729] mb-1">
                                                            {[exp.companyName || exp.company_name, exp.job_role?.name || exp.title || exp.role].filter(Boolean).join(', ')}
                                                        </h4>

                                                        {/* Location */}
                                                        {exp.location && (
                                                            <div className="flex items-center gap-1 text-gray-600 text-xs md:text-sm mb-2">
                                                                <MapPin className="w-3 h-3 md:w-4 md:h-4 2xl:w-5 2xl:h-5" />
                                                                <span>{exp.location}</span>
                                                            </div>
                                                        )}

                                                        {/* Date Range with Duration */}
                                                        {!isSentinelDate && (
                                                            <div className="flex items-center gap-2 mb-3">
                                                                <p className="text-gray-600 text-xs md:text-sm">
                                                                    {formatDisplayDate(startDate)} - {' '}
                                                                    {isCurrent ? 'Present' : formatDisplayDate(endDate)}
                                                                    {' '}({duration})
                                                                </p>
                                                            </div>
                                                        )}

                                                        {/* Description */}
                                                        {exp.description && (
                                                            <div className="mt-3"
                                                                ref={(el) => {
                                                                    experienceDescRefs.current[exp.id] = el;
                                                                }}
                                                            >
                                                                <BulletDescription
                                                                    text={exp.description}
                                                                    className="text-gray-700 font-jakarta font-medium text-[15px] md:text-base lg:text-lg leading-[1.5]"
                                                                    clampClass={expandedExperienceIds[exp.id] ? '' : 'line-clamp-3'}
                                                                />
                                                                {experienceOverflowIds[exp.id] && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setExpandedExperienceIds((prev) => ({
                                                                                ...prev,
                                                                                [exp.id]: !prev[exp.id],
                                                                            }))
                                                                        }
                                                                        className="mt-2 text-[#059669] text-xs md:text-sm font-semibold hover:underline"
                                                                    >
                                                                        {expandedExperienceIds[exp.id] ? 'Show less' : 'Show more'}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* Skills */}
                                                        {exp.skills && exp.skills.length > 0 && (
                                                            <div className="mt-4 flex flex-wrap gap-2">
                                                                {exp.skills.map((skill: any) => (
                                                                    <span
                                                                        key={skill.id}
                                                                        className="px-2.5 py-1 bg-gray-50 text-gray-600 text-[10px] md:text-xs rounded-md border border-gray-100 font-medium"
                                                                    >
                                                                        {skill.name}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    <ProfileSection
                                        title="Experience"
                                        illustration={IMAGES.experience}
                                        description="Add your work experience to build your career profile and get better job matches."
                                        buttonText="Add Experience"
                                        onAddClick={() => handleOpenModal('experience')}
                                    />
                                )}

                                {/* Education */}
                                {educations && educations.length > 0 ? (
                                    <div className="bg-[#F0FDF4] rounded-2xl p-6 md:p-8 2xl:p-12 shadow-sm border border-[#E2E8F0]">
                                        <div className="flex items-center justify-between mb-6 md:mb-8">
                                            <h3 className="text-base md:text-lg lg:text-xl xl:text-xl font-bold text-[#0F1729]">Education Qualification</h3>
                                            <button
                                                onClick={() => handleOpenModal('education')}
                                                className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-white border border-gray-100 shadow-sm flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-colors"
                                                aria-label="Add education"
                                            >
                                                <Plus strokeWidth={3} size={20} />
                                            </button>
                                        </div>
                                        <div className="space-y-3">
                                            {educations.map((edu: any, index: number) => {
                                                const startDateRaw = edu.startDate || edu.start_date;
                                                const endDateRaw = edu.endDate || edu.end_date;

                                                const formatMaybeDate = (value?: string) => {
                                                    if (!value) return null;
                                                    const parsed = new Date(value);
                                                    if (Number.isNaN(parsed.getTime())) return null;
                                                    return formatDisplayDate(parsed);
                                                };

                                                const startDateLabel = formatMaybeDate(startDateRaw);
                                                const endDateLabel = formatMaybeDate(endDateRaw);
                                                const dateRangeLabel = startDateLabel
                                                    ? `${startDateLabel} - ${endDateLabel || 'Present'}`
                                                    : (endDateLabel || 'Date not specified');

                                                const degreeLabel = edu.degree || 'Degree not specified';
                                                const fieldOfStudyLabel = edu.fieldOfStudy || edu.field_of_study || 'Field of Study not specified';

                                                return (
                                                    <div key={edu.id || `edu-${index}`} className="bg-white rounded-lg shadow-sm border border-transparent p-3 md:p-4 lg:p-5 xl:p-5 2xl:p-6 relative group">
                                                        <button
                                                            onClick={() => handleOpenModal('education', edu)}
                                                            className="absolute top-4 right-4 p-2 text-[#059669] hover:bg-green-50 rounded-full transition-colors border border-transparent hover:border-green-100"
                                                            aria-label="Edit education"
                                                        >
                                                            <FiEdit className="w-4 h-4" />
                                                        </button>

                                                        <h4 className="text-sm md:text-base lg:text-lg font-bold text-[#0F1729] mb-1">{edu.schoolName || edu.school_name}</h4>
                                                        <p className="text-xs md:text-sm lg:text-base text-gray-800 font-medium mb-2">{degreeLabel} in {fieldOfStudyLabel}</p>

                                                        {edu.location && (
                                                            <div className="flex items-center gap-1 text-gray-600 text-xs md:text-sm mb-2">
                                                                <MapPin className="w-3 h-3 md:w-4 md:h-4 2xl:w-5 2xl:h-5" />
                                                                <span>{edu.location}</span>
                                                            </div>
                                                        )}

                                                        <div className="flex items-center gap-2 mb-2">
                                                            <p className="text-gray-600 text-xs md:text-sm">
                                                                {dateRangeLabel}
                                                            </p>
                                                        </div>

                                                        {edu.gpa && (
                                                            <span className="inline-block bg-blue-50 text-blue-600 text-xs md:text-sm px-3 py-1 rounded-full font-medium">
                                                                Grade: {edu.gpa}
                                                            </span>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    <ProfileSection
                                        title="Education Qualification"
                                        illustration={IMAGES.education}
                                        description="Add your educational background to showcase your qualifications."
                                        buttonText="Add Education"
                                        onAddClick={() => handleOpenModal('education')}
                                    />
                                )}

                                {/* Projects */}
                                {projects && projects.length > 0 ? (
                                    <div className="bg-[#F0FDF4] rounded-2xl p-6 md:p-8 2xl:p-12 shadow-sm border border-[#E2E8F0]">
                                        <div className="flex items-center justify-between mb-6 md:mb-8">
                                            <h3 className="text-base md:text-lg lg:text-xl xl:text-xl font-bold text-[#0F1729]">Projects</h3>
                                            <button
                                                onClick={() => handleOpenModal('projects')}
                                                className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-white border border-gray-100 shadow-sm flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-colors"
                                                aria-label="Add project"
                                            >
                                                <Plus strokeWidth={3} size={20} />
                                            </button>
                                        </div>
                                        <div className="space-y-3">
                                            {projects.map((project: any) => {
                                                const startDateRaw = project.startDate || project.start_date;
                                                const endDateRaw = project.endDate || project.end_date;
                                                if (!startDateRaw) return null;
                                                const startDate = new Date(startDateRaw);
                                                const endDate = endDateRaw ? new Date(endDateRaw) : null;
                                                const isSentinelDate = startDate.getFullYear() === 2020 && startDate.getMonth() === 0 && startDate.getDate() === 1;

                                                return (
                                                    <div key={project.id} className="bg-white rounded-lg shadow-sm border border-transparent p-3 md:p-4 lg:p-5 xl:p-5 2xl:p-6 relative group">
                                                        <button
                                                            onClick={() => handleOpenModal('projects', project)}
                                                            className="absolute top-4 right-4 p-2 text-[#059669] hover:bg-green-50 rounded-full transition-colors border border-transparent hover:border-green-100"
                                                            aria-label="Edit project"
                                                        >
                                                            <FiEdit className="w-4 h-4" />
                                                        </button>
                                                        {/* Project Title */}
                                                        <h4 className="text-sm md:text-base lg:text-lg font-bold text-[#0F1729] mb-1">{project.title}</h4>

                                                        {/* Project URL */}
                                                        {(project.projectUrl || project.project_url) && (
                                                            <a href={project.projectUrl || project.project_url} target="_blank" rel="noopener noreferrer" className="text-[#059669] text-xs md:text-sm hover:underline mb-2 inline-flex items-center gap-1">
                                                                ?? View Project
                                                            </a>
                                                        )}

                                                        {/* Description */}
                                                        {project.description && (
                                                            <div className="mt-3"
                                                                ref={(el) => {
                                                                    projectDescRefs.current[project.id] = el;
                                                                }}
                                                            >
                                                                <BulletDescription
                                                                    text={project.description}
                                                                    className="text-gray-700 font-jakarta font-medium text-[15px] md:text-base lg:text-lg leading-[1.5]"
                                                                    clampClass={expandedProjectIds[project.id] ? '' : 'line-clamp-3'}
                                                                />
                                                                {projectOverflowIds[project.id] && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setExpandedProjectIds((prev) => ({
                                                                                ...prev,
                                                                                [project.id]: !prev[project.id],
                                                                            }))
                                                                        }
                                                                        className="mt-2 text-[#059669] text-xs md:text-sm font-semibold hover:underline"
                                                                    >
                                                                        {expandedProjectIds[project.id] ? 'Show less' : 'Show more'}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* Skills */}
                                                        {project.skills && project.skills.length > 0 && (
                                                            <div className="mt-4 flex flex-wrap gap-2">
                                                                {project.skills.map((skill: any) => (
                                                                    <span
                                                                        key={skill.id}
                                                                        className="px-2.5 py-1 bg-gray-50 text-gray-600 text-[10px] md:text-xs rounded-md border border-gray-100 font-medium"
                                                                    >
                                                                        {skill.name}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}

                                                        {/* Date Range */}
                                                        {!isSentinelDate && (
                                                            <div className="flex items-center gap-2 mt-2 mb-3">
                                                                <p className="text-gray-600 text-xs md:text-sm">
                                                                    {formatDisplayDate(startDate)} - {' '}
                                                                    {endDate ? formatDisplayDate(endDate) : 'Ongoing'}
                                                                </p>
                                                            </div>
                                                        )}

                                                        {/* Project Media Preview */}
                                                        {(project.projectUrl || project.project_url) && ((project.projectUrl || project.project_url).match(/\.(jpeg|jpg|gif|png|webp)$/i) || (project.projectUrl || project.project_url).includes('cloudinary.com')) && (
                                                            <div className="mt-3 mb-4 rounded-xl overflow-hidden border border-gray-100 shadow-sm max-h-48 md:max-h-64 2xl:max-h-80">
                                                                <img
                                                                    src={project.projectUrl || project.project_url}
                                                                    alt={project.title}
                                                                    className="w-full h-full object-cover"
                                                                    onError={(e) => (e.currentTarget.parentElement!.style.display = 'none')}
                                                                />
                                                            </div>
                                                        )}

                                                        {/* PDF Management UI */}
                                                        <div className="mt-4 pt-4 border-t border-gray-100">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                {(project.pdfUrl || project.pdf_url) ? (
                                                                    <>
                                                                        {/* Download PDF Button */}
                                                                        <button
                                                                            onClick={() => handleProjectPdfDownload(project.id, project.pdfUrl || project.pdf_url, project.title)}
                                                                            disabled={downloadingProjectPdfId === project.id}
                                                                            className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors text-xs md:text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                                                                        >
                                                                            {downloadingProjectPdfId === project.id ? (
                                                                                <>
                                                                                    <Loader2 size={14} className="animate-spin" />
                                                                                    <span>Downloading...</span>
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <Download size={14} />
                                                                                    <span>Download PDF</span>
                                                                                </>
                                                                            )}
                                                                        </button>
                                                                        {/* Delete PDF Button */}
                                                                        <button
                                                                            onClick={() => handleProjectPdfDelete(project.id)}
                                                                            className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors text-xs md:text-sm font-medium"
                                                                        >
                                                                            <Trash2 size={14} />
                                                                            <span>Delete PDF</span>
                                                                        </button>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        {/* Upload PDF Button */}
                                                                        <input
                                                                            ref={(el) => {
                                                                                projectPdfInputRefs.current[project.id] = el;
                                                                            }}
                                                                            type="file"
                                                                            accept="application/pdf"
                                                                            className="hidden"
                                                                            onChange={(e) => {
                                                                                const file = e.target.files?.[0];
                                                                                if (file) {
                                                                                    handleProjectPdfUpload(project.id, file);
                                                                                }
                                                                                e.target.value = '';
                                                                            }}
                                                                        />
                                                                        <button
                                                                            onClick={() => projectPdfInputRefs.current[project.id]?.click()}
                                                                            disabled={uploadingProjectPdfId === project.id}
                                                                            className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-colors text-xs md:text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                                                                        >
                                                                            {uploadingProjectPdfId === project.id ? (
                                                                                <>
                                                                                    <Loader2 size={14} className="animate-spin" />
                                                                                    <span>Uploading...</span>
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <Upload size={14} />
                                                                                    <span>Upload PDF</span>
                                                                                </>
                                                                            )}
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    <ProfileSection
                                        title="Projects"
                                        illustration={IMAGES.projects}
                                        description="Add your Projects to improve job matches"
                                        buttonText="Add New Projects"
                                        onAddClick={() => handleOpenModal('projects')}
                                    />
                                )}

                                {/* Certifications */}
                                {certifications && certifications.length > 0 ? (
                                    <div className="bg-[#F0FDF4] rounded-2xl p-6 md:p-8 2xl:p-12 shadow-sm border border-[#E2E8F0]">
                                        <div className="flex items-center justify-between mb-6 md:mb-8">
                                            <h3 className="text-base md:text-lg lg:text-xl xl:text-xl font-bold text-[#0F1729]">Certifications</h3>
                                            <button
                                                onClick={() => handleOpenModal('certifications')}
                                                className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-white border border-gray-100 shadow-sm flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-colors"
                                                aria-label="Add certification"
                                            >
                                                <Plus strokeWidth={3} size={20} />
                                            </button>
                                        </div>
                                        <div className="space-y-3">
                                            {certifications.map((cert) => {
                                                const issueDate = new Date(cert.issue_date);
                                                const expiryDate = cert.expiry_date ? new Date(cert.expiry_date) : null;

                                                return (
                                                    <div key={cert.id} className="bg-white rounded-lg shadow-sm border border-transparent p-3 md:p-4 lg:p-5 xl:p-5 2xl:p-6 relative group">
                                                        <button
                                                            onClick={() => handleOpenModal('certifications', cert)}
                                                            className="absolute top-4 right-4 p-2 text-[#059669] hover:bg-green-50 rounded-full transition-colors border border-transparent hover:border-green-100"
                                                            aria-label="Edit certification"
                                                        >
                                                            <FiEdit className="w-4 h-4" />
                                                        </button>
                                                        <h4 className="text-sm md:text-base lg:text-lg font-bold text-[#0F1729] mb-1">{cert.name}</h4>
                                                        <p className="text-xs md:text-sm lg:text-base text-gray-800 font-medium mb-2">{cert.issuer}</p>

                                                        <div className="flex items-center gap-2 mt-2 mb-3">
                                                            <p className="text-gray-600 text-xs md:text-sm font-medium">
                                                                {formatDisplayDate(issueDate)} - {' '}
                                                                {expiryDate ? formatDisplayDate(expiryDate) : 'No Expiry'}
                                                            </p>
                                                        </div>

                                                        {cert.credential_id && (
                                                            <p className="text-gray-600 text-xs md:text-sm mb-2">Credential ID: {cert.credential_id}</p>
                                                        )}

                                                        {cert.credential_url && (
                                                            <a href={cert.credential_url} target="_blank" rel="noopener noreferrer" className="text-[#059669] text-xs md:text-sm hover:underline">
                                                                View Credential
                                                            </a>
                                                        )}

                                                        {/* Certification Media Preview */}
                                                        {cert.credential_url && (cert.credential_url.match(/\.(jpeg|jpg|gif|png|webp)$/i) || cert.credential_url.includes('cloudinary.com')) && (
                                                            <div className="mt-4 rounded-xl overflow-hidden border border-gray-100 shadow-sm max-h-48 md:max-h-64 2xl:max-h-80">
                                                                <img
                                                                    src={cert.credential_url}
                                                                    alt={cert.name}
                                                                    className="w-full h-full object-cover"
                                                                    onError={(e) => (e.currentTarget.parentElement!.style.display = 'none')}
                                                                />
                                                            </div>
                                                        )}

                                                        {/* PDF Management UI */}
                                                        <div className="mt-4 pt-4 border-t border-gray-100">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                {(cert.pdf_url || cert.pdfUrl) ? (
                                                                    <>
                                                                        {/* Download PDF Button */}
                                                                        <button
                                                                            onClick={() => handleCertificationPdfDownload(cert.id, cert.pdf_url || cert.pdfUrl, cert.name)}
                                                                            disabled={downloadingCertificationPdfId === cert.id}
                                                                            className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors text-xs md:text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                                                                        >
                                                                            {downloadingCertificationPdfId === cert.id ? (
                                                                                <>
                                                                                    <Loader2 size={14} className="animate-spin" />
                                                                                    <span>Downloading...</span>
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <Download size={14} />
                                                                                    <span>Download PDF</span>
                                                                                </>
                                                                            )}
                                                                        </button>
                                                                        {/* Delete PDF Button */}
                                                                        <button
                                                                            onClick={() => handleCertificationPdfDelete(cert.id)}
                                                                            className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors text-xs md:text-sm font-medium"
                                                                        >
                                                                            <Trash2 size={14} />
                                                                            <span>Delete PDF</span>
                                                                        </button>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        {/* Upload PDF Button */}
                                                                        <input
                                                                            ref={(el) => {
                                                                                certificationPdfInputRefs.current[cert.id] = el;
                                                                            }}
                                                                            type="file"
                                                                            accept="application/pdf"
                                                                            className="hidden"
                                                                            onChange={(e) => {
                                                                                const file = e.target.files?.[0];
                                                                                if (file) {
                                                                                    handleCertificationPdfUpload(cert.id, file);
                                                                                }
                                                                                e.target.value = '';
                                                                            }}
                                                                        />
                                                                        <button
                                                                            onClick={() => certificationPdfInputRefs.current[cert.id]?.click()}
                                                                            disabled={uploadingCertificationPdfId === cert.id}
                                                                            className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-colors text-xs md:text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                                                                        >
                                                                            {uploadingCertificationPdfId === cert.id ? (
                                                                                <>
                                                                                    <Loader2 size={14} className="animate-spin" />
                                                                                    <span>Uploading...</span>
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <Upload size={14} />
                                                                                    <span>Upload PDF</span>
                                                                                </>
                                                                            )}
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    <ProfileSection
                                        title="Certification Completion"
                                        illustration={IMAGES.certifications}
                                        description="Add your Certificates to improve job matches"
                                        buttonText="Add Your Certificates"
                                        onAddClick={() => handleOpenModal('certifications')}
                                    />
                                )}

                                {/* Publications */}
                                {publications && publications.length > 0 ? (
                                    <div className="bg-[#F0FDF4] rounded-2xl p-6 md:p-8 2xl:p-12 shadow-sm border border-[#E2E8F0]">
                                        <div className="flex items-center justify-between mb-6 md:mb-8">
                                            <h3 className="text-base md:text-lg lg:text-xl xl:text-xl font-bold text-[#0F1729]">Publications & Patents</h3>
                                            <button
                                                onClick={() => handleOpenModal('publications')}
                                                className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-white border border-gray-100 shadow-sm flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-colors"
                                                aria-label="Add publication"
                                            >
                                                <Plus strokeWidth={3} size={20} />
                                            </button>
                                        </div>
                                        <div className="space-y-3">
                                            {publications.map((pub) => {
                                                const issueDate = pub.issue_date ? new Date(pub.issue_date) : null;

                                                return (
                                                    <div key={pub.id} className="bg-white rounded-lg shadow-sm border border-transparent p-3 md:p-4 lg:p-5 xl:p-5 2xl:p-6 relative group">
                                                        <button
                                                            onClick={() => handleOpenModal('publications', pub)}
                                                            className="absolute top-4 right-4 p-2 text-[#059669] hover:bg-green-50 rounded-full transition-colors border border-transparent hover:border-green-100"
                                                            aria-label="Edit publication"
                                                        >
                                                            <FiEdit className="w-4 h-4" />
                                                        </button>
                                                        <h4 className="text-base md:text-lg lg:text-xl font-bold text-[#0F1729] mb-2">{pub.title}</h4>

                                                        {pub.type && (
                                                            <p className="text-sm md:text-base lg:text-lg text-gray-800 font-medium mb-2">{pub.type}</p>
                                                        )}

                                                        {pub.authors && (
                                                            <p className="text-gray-600 text-xs md:text-sm mb-2">Authors: {pub.authors}</p>
                                                        )}

                                                        {(pub.journal || pub.volume || pub.issue) && (
                                                            <p className="text-gray-600 text-xs md:text-sm mb-2">
                                                                {pub.journal || 'Journal'}{pub.volume ? ` ? Vol ${pub.volume}` : ''}{pub.issue ? ` ? Issue ${pub.issue}` : ''}
                                                            </p>
                                                        )}

                                                        {issueDate && (
                                                            <div className="flex items-center gap-2 mt-2 mb-3">
                                                                <p className="text-gray-600 text-xs md:text-sm font-medium">
                                                                    {formatDisplayDate(issueDate)}
                                                                </p>
                                                            </div>
                                                        )}

                                                        {pub.abstract && (
                                                            <p className="text-gray-700 font-jakarta font-medium text-[15px] md:text-base lg:text-lg leading-[1.5] whitespace-pre-line mt-3">
                                                                {pub.abstract}
                                                            </p>
                                                        )}

                                                        {pub.url && (
                                                            <a href={pub.url} target="_blank" rel="noopener noreferrer" className="text-[#059669] text-xs md:text-sm hover:underline inline-flex items-center gap-1 mt-2">
                                                                <ExternalLink className="w-3 h-3 md:w-4 md:h-4" />
                                                                View Publication
                                                            </a>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    <ProfileSection
                                        title="Publications & Patents"
                                        illustration={IMAGES.publications}
                                        description="Add your Publication and patent rights"
                                        buttonText="Add New Publication"
                                        onAddClick={() => handleOpenModal('publications')}
                                    />
                                )}
                            </div>{/* end left column */}

                            {/* -- RIGHT SIDEBAR ----------------------------------- */}
                            <aside className="w-full lg:w-72 xl:w-80 shrink-0 lg:sticky lg:top-24 self-start flex flex-col gap-4 lg:max-h-[calc(100vh-7rem)] overflow-y-auto">

                                {/* Job Referrals Card */}
                                <div 
                                    onClick={() => navigate('/referral-request')}
                                    className="shrink-0 bg-gradient-to-br from-[#059669] to-[#047857] rounded-2xl border border-[#047857] shadow-lg p-4 cursor-pointer hover:shadow-xl hover:-translate-y-0.5 transition-all group z-10 text-white relative overflow-hidden"
                                >
                                    {/* Decorative subtle background circle */}
                                    <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-white opacity-10 rounded-full pointer-events-none"></div>
                                    
                                    <div className="flex items-center gap-2 mb-2 relative">
                                        <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm border border-white/30">
                                            <User size={14} className="text-white" />
                                        </div>
                                        <span className="text-sm font-bold tracking-wide">Job Referrals</span>
                                        <span className="ml-auto text-[10px] font-bold text-[#059669] bg-white px-2.5 py-0.5 rounded-full shadow-sm uppercase tracking-wider">New</span>
                                    </div>
                                    <p className="text-xs text-emerald-50 leading-relaxed mb-3 relative font-medium opacity-90">
                                        Get referred to top companies. Connect directly with insiders to boost your interview chances!
                                    </p>
                                    <div className="flex items-center text-xs font-bold text-white group-hover:text-emerald-100 transition-colors relative">
                                        <span>Request Referral Now</span>
                                        <ChevronRight size={14} className="ml-1 transform transition-transform group-hover:translate-x-1" />
                                    </div>
                                </div>

                                {/* PRO Tips Card */}
                                <div className="shrink-0 bg-gradient-to-br from-[#F0FDF4] to-[#DCFCE7] rounded-2xl border border-[#BBF7D0] shadow-sm p-4 z-10">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Sparkles size={14} className="text-[#059669]" />
                                        <span className="text-sm font-bold text-gray-900">PRO tips</span>
                                        <span className="ml-auto text-[10px] font-bold text-[#059669] bg-white border border-[#BBF7D0] px-2 py-0.5 rounded-full">?? Pro</span>
                                    </div>
                                    <p className="text-xs text-gray-600 leading-relaxed">
                                        Completeness with <span className="font-bold text-[#059669]">100% profile</span>. Completeness will be{' '}
                                        <span className="font-bold text-gray-900">2x more likely</span> to get job Opportunities.
                                    </p>
                                    <div className="mt-3 flex items-center justify-between">
                                        <div className="text-xs text-gray-500">
                                            <span className="font-bold text-gray-900 text-base">{completionPercent}%</span> complete
                                        </div>
                                        {completionPercent === 100 && (
                                            <span className="text-xs font-bold text-[#059669]">? Complete!</span>
                                        )}
                                    </div>
                                </div>


                                {/* My Resume Card */}
                                <div className="shrink-0 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

                                    {/* Header */}
                                    <div className="flex items-center justify-between px-4 pt-4 pb-2">
                                        <div className="flex items-center gap-2">
                                            <FileText size={16} className="text-[#059669]" />
                                            <span className="text-sm font-bold text-gray-900">My Resume</span>
                                        </div>
                                        <button
                                            onClick={(e) => {
                                                if (agentManaged?.isManagedByAgent) {
                                                    e.preventDefault();
                                                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                                    return;
                                                }
                                                navigate('/resume-builder');
                                            }}
                                            className="text-xs text-[#059669] font-semibold hover:underline flex items-center gap-0.5"
                                        >
                                            View all <ChevronRight size={12} />
                                        </button>
                                    </div>

                                    <div className="px-3 pb-3 flex flex-col gap-2">

                                        {/* -- Auto-generated default resume (only when 100% complete and no eligible resume exists) -- */}
                                        {completionPercent === 100 && !defaultResume && uploadedResumes.length === 0 && isCreatingResume && (
                                            <div className="flex items-center gap-2 p-2 rounded-xl border border-[#D1FAE5] bg-[#F0FDF4]">
                                                <span className="inline-block w-4 h-4 border-2 border-[#059669] border-t-transparent rounded-full animate-spin shrink-0" />
                                                <p className="text-[10px] text-[#059669] font-medium">Creating your default resume</p>
                                            </div>
                                        )}

                                        {completionPercent < 100 && !defaultResume && (
                                            <div className="p-2 rounded-xl bg-amber-50 border border-amber-100">
                                                <p className="text-[10px] text-amber-700">
                                                    Complete your profile to <span className="font-bold">100%</span> to auto-generate your default resume.
                                                </p>
                                                <div className="mt-1.5 h-1.5 w-full bg-amber-100 rounded-full overflow-hidden">
                                                    <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${completionPercent}%` }} />
                                                </div>
                                                <p className="text-[10px] text-amber-500 mt-0.5 text-right">{completionPercent}% complete</p>
                                            </div>
                                        )}

                                        {!defaultResume && sidebarSelectableResumes.length > 0 && (
                                            <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-100">
                                                <p className="text-[10px] text-emerald-700 font-medium">
                                                    Choose one of your resumes below to make it your default resume.
                                                </p>
                                            </div>
                                        )}

                                        {defaultResume && (
                                            <div className="rounded-xl border border-[#D1FAE5] overflow-hidden">
                                                {/* Default badge */}
                                                <div className="bg-[#059669] text-white text-[10px] font-bold px-3 py-0.5 flex items-center gap-1">
                                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                                                    Default
                                                </div>
                                                <div className="p-2.5 flex gap-2.5">
                                                    {/* Mini resume thumbnail */}
                                                    <div className="w-10 h-12 rounded border border-gray-200 bg-gray-50 shrink-0 flex flex-col gap-0.5 p-1 overflow-hidden">
                                                        <div className="h-1 bg-gray-300 rounded w-full" />
                                                        <div className="h-0.5 bg-gray-200 rounded w-3/4" />
                                                        <div className="h-0.5 bg-gray-200 rounded w-1/2" />
                                                        <div className="h-0.5 bg-[#059669]/30 rounded w-full mt-0.5" />
                                                        <div className="h-0.5 bg-gray-200 rounded w-full" />
                                                        <div className="h-0.5 bg-gray-200 rounded w-2/3" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-xs font-bold text-gray-900 truncate leading-tight">
                                                            {defaultResume.headline || 'Professional Default resume'}
                                                        </p>
                                                        <p className="text-[10px] text-gray-400 mt-0.5">
                                                            {isSystemDefaultResume
                                                                ? 'System-generated default resume used for profile data'
                                                                : 'Explicitly selected as your default resume'}
                                                        </p>
                                                        <p className="text-[10px] text-[#059669] mt-0.5 flex items-center gap-0.5">
                                                            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg>
                                                            Last Synced just Now
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="px-2.5 pb-2.5 space-y-1.5 mt-2">
                                                    <button
                                                        onClick={handleDownloadResume}
                                                        disabled={isDownloadingResume || (isSystemDefaultResume && completionPercent < MIN_PROFILE_COMPLETION_FOR_DOWNLOAD)}
                                                        className={`w-full flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-bold text-white transition-colors ${(!isSystemDefaultResume || completionPercent >= MIN_PROFILE_COMPLETION_FOR_DOWNLOAD)
                                                            ? 'bg-[#059669] hover:bg-[#047857]'
                                                            : 'bg-gray-300 cursor-not-allowed'
                                                            }`}
                                                        title={(isSystemDefaultResume && completionPercent < MIN_PROFILE_COMPLETION_FOR_DOWNLOAD) ? `Complete your profile to ${MIN_PROFILE_COMPLETION_FOR_DOWNLOAD}% to download` : 'Download resume'}
                                                    >
                                                        <Download size={11} /> {isDownloadingResume ? 'Downloading...' : 'Download'}
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {/* -- Non-default, non-manual resume cards (includes system-generated) -- */}
                                        {sidebarSelectableResumes.map((resume) => {
                                            const isSystemResume = isSystemGeneratedResume(resume);
                                            return (
                                                <div key={resume.id} className="rounded-xl border border-gray-200 overflow-hidden">
                                                    <div className="p-2.5 flex gap-2.5">
                                                        {/* Resume icon */}
                                                        <div className="w-9 h-10 rounded border border-green-100 bg-green-50 shrink-0 flex items-center justify-center">
                                                            <FileText size={18} className="text-[#059669]" />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <p className="text-xs font-semibold text-gray-900 truncate leading-tight">{resume.headline || 'Resume'}</p>
                                                            {isSystemResume ? (
                                                                <p className="text-[10px] text-amber-700 mt-0.5">System-generated resume from your profile</p>
                                                            ) : resume.created_at ? (
                                                                <p className="text-[10px] text-gray-400 mt-0.5">
                                                                    Created on {formatUtcToLocal(resume.created_at, { format: 'DD MMM, YYYY', fallback: '' })}
                                                                </p>
                                                            ) : null}
                                                            <p className="text-[10px] text-[#059669] mt-0.5 flex items-center gap-0.5">
                                                                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg>
                                                                Last Synced just Now
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="px-2.5 pb-2.5 flex justify-end">
                                                        <button
                                                            onClick={() => handleSetDefault(resume.id)}
                                                            disabled={settingDefaultId === resume.id}
                                                            className="text-[11px] font-semibold text-[#059669] hover:underline disabled:opacity-50"
                                                        >
                                                            {settingDefaultId === resume.id ? 'Setting...' : 'Set as Default'}
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}{/* end sidebarSelectableResumes.map */}

                                    </div>{/* end px-3 pb-3 */}
                                </div>{/* end My Resume Card */}

                                <div className="grid grid-cols-1 gap-3">
                                    {/* Active Looking Card */}
                                    <div className="bg-[linear-gradient(180deg,#FEFFFF_0%,#D4F4FD_100%)] border border-[#D1FAE5] rounded-xl p-3 flex items-center gap-2 shadow-sm w-full">
                                        <div className="w-10 h-10 bg-transparent rounded-lg flex items-center justify-center shrink-0">
                                            <img
                                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770980583/Gemini_Generated_Image_4hn74p4hn74p4hn7-removebg-preview_1_fszzx3.png"
                                                alt="Active"
                                                className="w-full h-full object-contain"
                                            />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-bold text-gray-900 text-xs md:text-sm mb-0.5 leading-tight">Actively looking for jobs</h3>
                                            <p className="text-[10px] text-gray-500 mb-1.5 truncate">User Experience designer, Product design</p>
                                            <button
                                                onClick={() => navigate('/jobs')}
                                                className="flex items-center gap-1 bg-[#059669] hover:bg-[#047857] text-white px-2.5 py-1 rounded-full text-[9px] md:text-[10px] font-bold transition-colors"
                                            >
                                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
                                                Job Portal
                                            </button>
                                        </div>
                                    </div>

                                    {/* ATS Score Card */}
                                    <div className="bg-[linear-gradient(180deg,#FEFFFF_0%,#D4F4FD_100%)] border border-[#BAE6FD] rounded-xl p-3 flex items-center gap-2 shadow-sm w-full">
                                        <div className="w-10 h-10 bg-transparent rounded-full flex items-center justify-center shrink-0">
                                            <img
                                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770980582/speedometer_3563395_1_rud5je.png"
                                                alt="ATS Score"
                                                className="w-full h-full object-contain"
                                            />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-bold text-gray-900 text-xs md:text-sm mb-0.5 leading-tight">Check your ATS score</h3>
                                            <p className="text-[10px] text-gray-500 mb-1.5 truncate">User Experience designer</p>
                                            <button
                                                onClick={() => navigate('/ats-check')}
                                                className="bg-[#059669] hover:bg-[#047857] text-white px-2.5 py-1 rounded-full text-[9px] md:text-[10px] font-bold transition-colors"
                                            >
                                                Check Score
                                            </button>
                                        </div>
                                    </div>
                                </div>

                            </aside>

                        </div>{/* end two-col flex */}
                    </>
                )}
            </div>

            <Modal
                isOpen={!!activeModal}
                onClose={handleCloseModal}
                title={activeModal
                    ? activeModal === 'about'
                        ? `${hasAboutData ? 'Edit' : 'Add'} About & Skills`
                        : `${editingItem ? 'Edit ' : 'Add '}${activeModal.charAt(0).toUpperCase() + activeModal.slice(1)}`
                    : ''}
            >
                {activeModal && (
                    <ProfileForm
                        type={activeModal}
                        initialData={editingItem || (activeModal === 'about' ? { about: aboutText, profile_skills: profileSkills } : null)}
                        isEditMode={activeModal === 'about' ? hasAboutData : !!editingItem}
                        onClose={handleCloseModal}
                    />
                )}
            </Modal>
        </div>
    );
};
