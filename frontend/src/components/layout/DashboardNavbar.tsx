import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PenSquare } from 'lucide-react';

import {
    LayoutGrid,
    Briefcase,
    ClipboardCheck,
    Building2,
    FileText,
    FileEdit,
    FileCheck,
    FileSearch,
    MessageCircleQuestion,
    BookOpen,
    Trophy,
    Code2,
    Star,
    Bell,
    User,
    Menu,
    X,
    ChevronDown,
    Settings,
    LogOut,
    CreditCard,
    Users2,
    DollarSign
} from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import logo from '../../assets/finallogo.png';
import { getRoleNavigationConfig } from '../../config/roleNavigationConfig';

export default function DashboardNavbar() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isCareerHubOpen, setIsCareerHubOpen] = useState(false);
    const [isResourcesOpen, setIsResourcesOpen] = useState(false);
    const careerHubRef = useRef<HTMLDivElement>(null);
    const resourcesRef = useRef<HTMLDivElement>(null);
    const profileRef = useRef<HTMLDivElement>(null);
    const location = useLocation();
    const navigate = useNavigate();
    const { signOut } = useAuth();
    const [isProfileOpen, setIsProfileOpen] = useState(false);

    const isActive = (path: string) => location.pathname === path;

    // Get role-based configuration
    const userRole = localStorage.getItem('userRole');
    const roleConfig = getRoleNavigationConfig(userRole);
    const isAuthor = userRole === 'author';

    const isAuthorRoute = location.pathname.startsWith('/author/resources');
    const isCareerHubActive = ['/job-match', '/ats-check', '/cover-letters'].some((p) =>
        location.pathname.startsWith(p)
    );
    const isResourcesActive = ['/resources'].some((p) =>
        location.pathname.startsWith(p) && !location.pathname.startsWith('/author/resources')
    );

    // Close Career Hub dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (careerHubRef.current && !careerHubRef.current.contains(e.target as Node)) {
                setIsCareerHubOpen(false);
            }
            if (resourcesRef.current && !resourcesRef.current.contains(e.target as Node)) {
                setIsResourcesOpen(false);
            }
            if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
                setIsProfileOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Close dropdowns on route change
    useEffect(() => {
        setIsCareerHubOpen(false);
        setIsResourcesOpen(false);
        setIsProfileOpen(false);
    }, [location.pathname]);

    const navItemsBefore = [
        { label: 'Dashboard', path: '/dashboard', icon: LayoutGrid },
        { label: 'Jobs', path: '/jobs', icon: Briefcase },
        { label: 'My Jobs', path: '/my-jobs', icon: ClipboardCheck },
        { label: 'Companies', path: '/companies', icon: Building2 },
        { label: 'AI Resume Builder', path: '/resume-builder', icon: FileText },
    ];

    const navItemsAfter = [
        { label: 'Consultation', path: '/consultation', icon: MessageCircleQuestion },
        { label: 'Success Stories', path: '/success-stories', icon: Star },
        ...(roleConfig.showNotifications ? [{ label: 'Notification', path: '/notifications', icon: Bell }] : []),
    ];

    const profileMenuItems = [
        { label: 'Profile', path: roleConfig.profilePath, icon: User },
        { label: 'Billing', path: '/billing', icon: CreditCard },
        { label: 'Pricing', path: '/pricing', icon: DollarSign },
        { label: 'Referrals', path: '/referrals', icon: Users2 },
    ];

    const handleLogOut = async () => {
        setIsProfileOpen(false);
        await signOut();
        navigate('/');
    };

    const allMobileItems = [...navItemsBefore, ...navItemsAfter];

    useEffect(() => {
        document.body.style.overflow = isMenuOpen ? 'hidden' : 'auto';
    }, [isMenuOpen]);

    return (
        <nav className="sticky top-0 z-50 w-full bg-white border-b border-gray-200 shadow-sm">
            <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-20">

                    {/* Logo */}
                    <div className="flex-shrink-0 flex items-center gap-2">
                        <Link to="/dashboard">
                            <img
                                src={logo}
                                alt="Career Panda"
                                className="h-36 md:h-40 lg:h-48 xl:h-56 2xl:h-64 w-auto object-contain"
                            />
                        </Link>
                    </div>

                    {/* Desktop Navigation - Right Aligned */}
                    <div className="hidden lg:flex ml-auto items-center space-x-0.5 xl:space-x-1 px-2 xl:px-4">
                        {/* Items before Career Hub */}
                        {navItemsBefore.map((item) => {
                            const active = isActive(item.path);
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.label}
                                    to={item.path}
                                    className={`flex flex-col items-center justify-center px-1.5 xl:px-3 py-2 rounded-lg transition-all duration-200 group min-w-[65px] xl:min-w-[80px]
                                    ${active ? 'text-[#059669]' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                                >
                                    <Icon size={20} strokeWidth={active ? 2.5 : 2}
                                        className={`mb-1 transition-transform group-hover:scale-110 xl:w-6 xl:h-6 ${active ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                    />
                                    <span className={`text-[9px] xl:text-[11px] font-medium whitespace-nowrap ${active ? 'font-bold' : ''}`}>
                                        {item.label}
                                    </span>
                                </Link>
                            );
                        })}

                        {/* Career Hub dropdown — sits right after AI Resume Builder */}
                        <div ref={careerHubRef} className="relative">
                            <button
                                type="button"
                                onClick={() => setIsCareerHubOpen((prev) => !prev)}
                                className={`flex flex-col items-center justify-center px-1.5 xl:px-3 py-2 rounded-lg transition-all duration-200 group min-w-[65px] xl:min-w-[80px]
                                ${isCareerHubActive ? 'text-[#059669] bg-gray-50' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                            >
                                <div className="flex items-center gap-0.5 mb-1">
                                    <FileEdit size={20} strokeWidth={isCareerHubActive ? 2.5 : 2}
                                        className={`transition-transform group-hover:scale-110 xl:w-6 xl:h-6 ${isCareerHubActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                    />
                                    <ChevronDown size={12}
                                        className={`transition-transform ${isCareerHubOpen ? 'rotate-180' : ''} ${isCareerHubActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                    />
                                </div>
                                <span className={`text-[9px] xl:text-[11px] font-medium whitespace-nowrap ${isCareerHubActive ? 'font-bold' : ''}`}>
                                    Career Hub
                                </span>
                            </button>

                            {isCareerHubOpen && (
                                <div className="absolute left-0 top-full mt-1 w-48 rounded-xl bg-white shadow-xl border border-gray-100 py-1.5 z-[100]">
                                    <Link to="/ats-check" onClick={() => setIsCareerHubOpen(false)}
                                        className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors text-gray-700 hover:bg-gray-50`}
                                    >
                                        <FileCheck className="w-4 h-4 text-gray-600" />
                                        ATS Scanner
                                    </Link>
                                    <Link to="/job-match" onClick={() => setIsCareerHubOpen(false)}
                                        className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors text-gray-700 hover:bg-gray-50`}
                                    >
                                        <FileSearch className="w-4 h-4 text-gray-600" />
                                        Job Match
                                    </Link>
                                    <Link to="/cover-letters" onClick={() => setIsCareerHubOpen(false)}
                                        className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors text-gray-700 hover:bg-gray-50`}
                                    >
                                        <FileEdit className="w-4 h-4 text-gray-600" />
                                        Cover letter
                                    </Link>
                                </div>
                            )}
                        </div>

                        {/* Resources dropdown */}
                        <div ref={resourcesRef} className="relative">
                            <button
                                type="button"
                                onClick={() => setIsResourcesOpen((prev) => !prev)}
                                className={`flex flex-col items-center justify-center px-1.5 xl:px-3 py-2 rounded-lg transition-all duration-200 group min-w-[65px] xl:min-w-[80px]
                                ${isResourcesActive ? 'text-[#059669] bg-gray-50' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                            >
                                <div className="flex items-center gap-0.5 mb-1">
                                    <BookOpen size={20} strokeWidth={isResourcesActive ? 2.5 : 2}
                                        className={`transition-transform group-hover:scale-110 xl:w-6 xl:h-6 ${isResourcesActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                    />
                                    <ChevronDown size={12}
                                        className={`transition-transform ${isResourcesOpen ? 'rotate-180' : ''} ${isResourcesActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                    />
                                </div>
                                <span className={`text-[9px] xl:text-[11px] font-medium whitespace-nowrap ${isResourcesActive ? 'font-bold' : ''}`}>
                                    Resource
                                </span>
                            </button>

                            {isResourcesOpen && (
                                <div className="absolute left-0 top-full mt-1 w-52 rounded-xl bg-white shadow-xl border border-gray-100 py-1.5 z-[100]">
                                    <Link to="/resources/articles" onClick={() => setIsResourcesOpen(false)}
                                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                                    >
                                        <FileText className="w-4 h-4 text-gray-500" />
                                        Articles
                                    </Link>
                                    <Link to="/resources/rankings" onClick={() => setIsResourcesOpen(false)}
                                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                                    >
                                        <Trophy className="w-4 h-4 text-amber-500" />
                                        Company Rankings
                                    </Link>
                                    <Link to="/resources/interviews" onClick={() => setIsResourcesOpen(false)}
                                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                                    >
                                        <Code2 className="w-4 h-4 text-violet-500" />
                                        Interview Prep
                                    </Link>
                                </div>
                            )}
                        </div>

                        {/* Items after Resources */}
                        {navItemsAfter.map((item) => {
                            const active = isActive(item.path);
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.label}
                                    to={item.path}
                                    className={`flex flex-col items-center justify-center px-1.5 xl:px-3 py-2 rounded-lg transition-all duration-200 group min-w-[65px] xl:min-w-[80px]
                                    ${active ? 'text-[#059669]' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                                >
                                    <Icon size={20} strokeWidth={active ? 2.5 : 2}
                                        className={`mb-1 transition-transform group-hover:scale-110 xl:w-6 xl:h-6 ${active ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                    />
                                    <span className={`text-[9px] xl:text-[11px] font-medium whitespace-nowrap ${active ? 'font-bold' : ''}`}>
                                        {item.label}
                                    </span>
                                </Link>
                            );
                        })}

                        {/* Author Portal — last item, only visible to authors */}
                        {isAuthor && (
                            <Link
                                to="/author/resources/dashboard"
                                className={`flex flex-col items-center justify-center px-1.5 xl:px-3 py-2 rounded-lg transition-all duration-200 group min-w-[65px] xl:min-w-[80px]
                                ${isAuthorRoute ? 'text-[#059669] bg-[#ECFDF5]' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                            >
                                <div className="relative">
                                    <PenSquare size={20} strokeWidth={isAuthorRoute ? 2.5 : 2}
                                        className={`mb-1 transition-transform group-hover:scale-110 xl:w-6 xl:h-6 ${isAuthorRoute ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                    />
                                    <span className="absolute -top-1 -right-2 bg-[#059669] text-white text-[7px] font-bold px-1 rounded-full leading-tight">FOR</span>
                                </div>
                                <span className={`text-[9px] xl:text-[11px] font-medium whitespace-nowrap ${isAuthorRoute ? 'font-bold' : ''}`}>
                                    Authors
                                </span>
                            </Link>
                        )}

                        {/* Profile Dropdown */}
                        <div ref={profileRef} className="relative ml-2">
                            <button
                                onClick={() => setIsProfileOpen(!isProfileOpen)}
                                className={`flex flex-col items-center justify-center px-1.5 xl:px-3 py-2 rounded-lg transition-all duration-200 group min-w-[65px] xl:min-w-[80px]
                                ${isActive(roleConfig.profilePath) || isProfileOpen ? 'text-[#059669] bg-gray-50' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                            >
                                <div className="flex items-center gap-0.5 mb-1">
                                    <User size={20} strokeWidth={isActive(roleConfig.profilePath) ? 2.5 : 2}
                                        className={`transition-transform group-hover:scale-110 xl:w-6 xl:h-6 ${isActive(roleConfig.profilePath) ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                    />
                                    <ChevronDown size={12}
                                        className={`transition-transform ${isProfileOpen ? 'rotate-180' : ''} ${isActive(roleConfig.profilePath) ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                    />
                                </div>
                                <span className={`text-[9px] xl:text-[11px] font-medium whitespace-nowrap ${isActive(roleConfig.profilePath) ? 'font-bold' : ''}`}>
                                    Profile
                                </span>
                            </button>

                            {isProfileOpen && (
                                <div className="absolute right-0 top-full mt-1 w-52 rounded-xl bg-white shadow-xl border border-gray-100 py-1.5 z-[100]">
                                    {profileMenuItems.map((item) => {
                                        const Icon = item.icon;
                                        return (
                                            <Link
                                                key={item.label}
                                                to={item.path}
                                                onClick={() => setIsProfileOpen(false)}
                                                className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                                            >
                                                <Icon className={`w-4 h-4 ${isActive(item.path) ? 'text-[#059669]' : 'text-gray-500'}`} />
                                                <span className={isActive(item.path) ? 'text-[#059669] font-semibold' : ''}>
                                                    {item.label}
                                                </span>
                                            </Link>
                                        );
                                    })}
                                    <div className="my-1 border-t border-gray-100" />
                                    <button
                                        onClick={handleLogOut}
                                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors text-left"
                                    >
                                        <LogOut className="w-4 h-4 text-red-500" />
                                        Log Out
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Mobile Menu Toggle */}
                    <button
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        className="lg:hidden ml-auto p-2 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 focus:outline-none"
                    >
                        {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                </div>
            </div>

            {/* Mobile Menu */}
            {isMenuOpen && (
                <div className="lg:hidden fixed inset-0 top-[80px] bg-white z-40 overflow-y-auto pb-20">
                    <div className="px-4 pt-2 pb-6 space-y-2">
                        {allMobileItems.map((item) => {
                            const active = isActive(item.path);
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.label}
                                    to={item.path}
                                    onClick={() => setIsMenuOpen(false)}
                                    className={`flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium transition-colors
                                    ${active ? 'bg-[#ECFDF5] text-[#059669]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                                >
                                    <Icon size={20} />
                                    {item.label}
                                </Link>
                            );
                        })}

                        {/* Mobile Profile Section */}
                        {!isAuthor && (
                            <div className="mt-2 border-t border-gray-100 pt-3">
                                <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                                    Account
                                </div>
                                {profileMenuItems.map((item) => (
                                    <Link
                                        key={item.label}
                                        to={item.path}
                                        onClick={() => setIsMenuOpen(false)}
                                        className={`flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium transition-colors
                                        ${isActive(item.path) ? 'bg-[#ECFDF5] text-[#059669]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                                    >
                                        <item.icon size={20} />
                                        {item.label}
                                    </Link>
                                ))}
                                <button
                                    onClick={handleLogOut}
                                    className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-red-600 hover:bg-red-50 transition-colors"
                                >
                                    <LogOut size={20} />
                                    Log Out
                                </button>
                            </div>
                        )}
                        {/* Author Portal — mobile, only for authors */}
                        {isAuthor && (
                            <div className="mt-2 border-t border-gray-100 pt-3">
                                <div className="px-4 py-2 text-xs font-semibold text-[#059669] uppercase tracking-wide flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#059669] inline-block" />
                                    For Authors
                                </div>
                                {[
                                    { label: 'Author Dashboard', path: '/author/resources/dashboard' },
                                    { label: 'Content Library', path: '/author/resources/posts' },
                                    { label: 'New Article', path: '/author/resources/posts/new' },
                                    { label: 'Ranking Builder', path: '/author/resources/rankings/new' },
                                    { label: 'Interview Builder', path: '/author/resources/interviews/new' },
                                ].map((item) => (
                                    <Link
                                        key={item.path}
                                        to={item.path}
                                        onClick={() => setIsMenuOpen(false)}
                                        className={`flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium transition-colors
                                        ${location.pathname === item.path ? 'bg-[#ECFDF5] text-[#059669]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                                    >
                                        {item.label}
                                    </Link>
                                ))}
                            </div>
                        )}

                        {/* Resources section in mobile menu */}
                        <div className="mt-2 border-t border-gray-100 pt-3">
                            <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                                Resources
                            </div>
                            {[
                                { label: 'All Resources', path: '/resources' },
                                { label: 'Articles', path: '/resources/articles' },
                                { label: 'Company Rankings', path: '/resources/rankings' },
                                { label: 'Interview Prep', path: '/resources/interviews' },
                            ].map((item) => (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    onClick={() => setIsMenuOpen(false)}
                                    className={`flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium transition-colors
                                    ${location.pathname === item.path ? 'bg-[#ECFDF5] text-[#059669]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                                >
                                    {item.label}
                                </Link>
                            ))}
                        </div>

                        {/* Career Hub section in mobile menu */}
                        <div className="mt-2 border-t border-gray-100 pt-3">
                            <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                                Career Hub
                            </div>
                            <Link
                                to="/ats-check"
                                onClick={() => setIsMenuOpen(false)}
                                className={`flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium transition-colors
                                ${location.pathname.startsWith('/ats-check') ? 'bg-[#ECFDF5] text-[#059669]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                            >
                                ATS Scanner
                            </Link>
                            <Link
                                to="/job-match"
                                onClick={() => setIsMenuOpen(false)}
                                className={`flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium transition-colors
                                ${location.pathname.startsWith('/job-match') ? 'bg-[#ECFDF5] text-[#059669]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                            >
                                Job Match
                            </Link>
                            <Link
                                to="/cover-letters"
                                onClick={() => setIsMenuOpen(false)}
                                className={`flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium transition-colors
                                ${location.pathname.startsWith('/cover-letters') ? 'bg-[#ECFDF5] text-[#059669]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                            >
                                Cover Letter
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </nav>
    );
}
