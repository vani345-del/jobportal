import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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
    Star,
    BookOpen,
    Trophy,
    Code2,
    User,
    Menu,
    X,
    ChevronDown,
    LogOut,
    CreditCard,
    Users2,
    DollarSign,
    PenSquare,
    Settings,
    RefreshCcw,
    MessageSquare,
    Shield,
    Megaphone,
    CircleDollarSign,
    Wallet,
    Calendar,
    Clock3,
    Ticket,
    UserCheck,
    Rocket,
    TrendingUp,
    Database,
    GraduationCap,
    Globe,
    Package,
    Activity,
    Lock,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import logo from '../../assets/CareerPanda-final-logo.png';
import NotificationDropdown from '../notifications/NotificationDropdown';
import ActingAsBanner from '../agent/ActingAsBanner';
import type { RootState } from '../../store';
import { hasAnyDelegationScope } from '../../utils/delegationScopes';

type NavItem = {
    label: string;
    path: string;
    icon: any;
    requiredScopes?: string[];
    hideInDelegation?: boolean;
    subItems?: NavItem[];
};

const NavDropdownItem = ({ item, isActiveFunc }: { item: NavItem, isActiveFunc: (path: string) => boolean }) => {
    const [isOpen, setIsOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const isActive = item.subItems?.some(sub => isActiveFunc(sub.path));
    const Icon = item.icon;

    return (
        <div ref={ref} className="relative flex items-center h-full">
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className={`flex flex-col items-center justify-center min-w-[52px] lg:min-w-[56px] xl:min-w-[60px] px-2 xl:px-3 py-2 rounded-lg transition-all duration-200 group
                    ${isActive ? 'text-[#059669] bg-gray-50' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
            >
                <div className="flex items-center gap-0.5 mb-1">
                    <Icon size={18} strokeWidth={isActive ? 2.5 : 2}
                        className={`transition-transform group-hover:scale-110 ${isActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                    />
                    <ChevronDown size={12}
                        className={`transition-transform ${isOpen ? 'rotate-180' : ''} ${isActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                    />
                </div>
                <span className={`text-[9px] xl:text-[10px] font-medium whitespace-nowrap ${isActive ? 'font-bold' : ''}`}>
                    {item.label}
                </span>
            </button>
            {isOpen && (
                <div className="absolute left-0 top-[calc(100%+1px)] w-48 rounded-xl bg-white shadow-xl border border-gray-100 py-1.5 z-[9999]">
                    {item.subItems?.map(sub => {
                        const SubIcon = sub.icon;
                        return (
                            <Link key={sub.label} to={sub.path} onClick={() => setIsOpen(false)}
                                className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                            >
                                <SubIcon className="w-4 h-4 text-gray-500" />
                                {sub.label}
                            </Link>
                        )
                    })}
                </div>
            )}
        </div>
    );
};

export default function DashboardNavbar() {
    const SHOW_SUCCESS_STORIES = false;
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isCareerHubOpen, setIsCareerHubOpen] = useState(false);
    const [isResourcesOpen, setIsResourcesOpen] = useState(false);
    const [isMasterDataOpen, setIsMasterDataOpen] = useState(false);
    const careerHubRef = useRef<HTMLDivElement>(null);
    const resourcesRef = useRef<HTMLDivElement>(null);
    const profileRef = useRef<HTMLDivElement>(null);
    const masterDataRef = useRef<HTMLDivElement>(null);
    const location = useLocation();
    const navigate = useNavigate();
    const { signOut } = useAuth();
    const [isProfileOpen, setIsProfileOpen] = useState(false);

    const isActive = (path: string) => {
        if (path === '/consultation-booking') {
            return (
                location.pathname.startsWith('/consultation-booking') ||
                location.pathname.startsWith('/consultation')
            );
        }

        return location.pathname === path || location.pathname.startsWith(`${path}/`);
    };
    const currentRole = String(localStorage.getItem('userRole') || '').trim().toLowerCase();
    const isJobSeeker = currentRole === 'job seeker';
    const isAuthor = currentRole === 'author';
    const isAdmin = currentRole === 'admin' || currentRole === 'super admin' || currentRole === 'superadmin';
    const isConsultant = currentRole === 'consultant';
    const isRecruiter = currentRole === 'recruiter';
    const isAgent = currentRole === 'agent';
    const delegation = useSelector((state: RootState) => state.delegation);
    const agentManaged = useSelector((state: RootState) => (state as any).agentManaged); // Using any temporarily if RootState isn't perfectly typed yet
    const isDelegatedAgentSession = isAgent && Boolean(delegation.userId);

    const isDelegatedFeatureAllowed = (requiredScopes?: string[]) => {
        if (!isDelegatedAgentSession || !requiredScopes?.length) {
            return true;
        }

        return hasAnyDelegationScope(delegation.scopes, requiredScopes);
    };

    const filterDelegatedNavItems = (items: NavItem[]) =>
        items.filter((item) => {
            if (!isDelegatedAgentSession) {
                return true;
            }

            if (item.hideInDelegation) {
                return false;
            }

            return isDelegatedFeatureAllowed(item.requiredScopes);
        });

    const isAuthorRoute = location.pathname.startsWith('/author/resources');
    const isAdminRoute = location.pathname.startsWith('/admin');
    const isConsultantRoute = location.pathname.startsWith('/consultant/profile');
    const isRecruiterRoute = location.pathname.startsWith('/recruiter');
    const isAgentRoute = location.pathname.startsWith('/agent');
    const shouldShowRoleApplyActions = !isAdminRoute && isJobSeeker;
    const isResourcesActive = ['/resources'].some(
        (p) => isActive(p) && !location.pathname.startsWith('/author/resources')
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
            if (masterDataRef.current && !masterDataRef.current.contains(e.target as Node)) {
                setIsMasterDataOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const navItemsBefore: NavItem[] = [
        { label: 'Dashboard', path: '/dashboard', icon: LayoutGrid, hideInDelegation: true },
        { label: 'Jobs', path: '/jobs', icon: Briefcase, requiredScopes: ['jobs.read'] },
        { label: 'My Jobs', path: '/my-jobs', icon: ClipboardCheck, requiredScopes: ['jobs.read'] },
        { label: 'Companies', path: '/companies', icon: Building2, requiredScopes: ['jobs.read'] },
        { label: 'AI Resume Builder', path: '/resume-builder', icon: FileEdit, requiredScopes: ['resume.read', 'resume.write'] },
    ];

    const navItemsAfter: NavItem[] = [
        { label: 'Consultation', path: '/consultation-booking', icon: MessageSquare, hideInDelegation: true },
        ...(SHOW_SUCCESS_STORIES ? [{ label: 'Success Stories', path: '/success-stories', icon: Star, hideInDelegation: true }] : []),
    ];

    const careerHubItems: NavItem[] = [
        { label: 'ATS Scanner', path: '/ats-check', icon: FileCheck, requiredScopes: ['ats.read'] },
        { label: 'Job Match', path: '/jobmatch', icon: FileSearch, requiredScopes: ['job-match.read', 'job-match.write'] },
        { label: 'Cover letter', path: '/cover-letters', icon: FileEdit, requiredScopes: ['coverletter.read', 'coverletter.write'] },
    ];

    const profileMenuItems: NavItem[] = [
        { label: 'Profile', path: '/profile', icon: User, hideInDelegation: true },
        { label: 'My Vault', path: '/my-vault', icon: FileText, hideInDelegation: true },
        { label: 'My Events', path: '/events/my', icon: Ticket, hideInDelegation: true },
        { label: 'Account Settings', path: '/account-settings', icon: Settings, hideInDelegation: true },
        { label: 'Billing', path: '/billing', icon: CreditCard, hideInDelegation: true },
        { label: 'Pricing', path: '/pricing', icon: DollarSign, hideInDelegation: true },
        // { label: 'Referral Request', path: '/referral-request', icon: UserCheck, hideInDelegation: true },
        { label: 'Referrals', path: '/referrals', icon: Users2, hideInDelegation: true },
        { label: 'Self Marketing', path: agentManaged?.isManagedByAgent ? '/self-marketing/dashboard' : '/self-marketing', icon: Rocket, hideInDelegation: true },
    ];

    const visibleNavItemsBefore = filterDelegatedNavItems(navItemsBefore);
    const visibleNavItemsAfter = filterDelegatedNavItems(navItemsAfter);
    const visibleCareerHubItems = filterDelegatedNavItems(careerHubItems);
    const visibleProfileMenuItems = filterDelegatedNavItems(profileMenuItems);

    const masterDataItems = [
        { label: 'Degrees', path: '/admin/master-data/degrees', icon: GraduationCap },
        { label: 'Fields of Study', path: '/admin/master-data/fields-of-study', icon: BookOpen },
        { label: 'Industries', path: '/admin/master-data/industries', icon: Building2 },
        { label: 'Job Roles', path: '/admin/master-data/job-roles', icon: Briefcase },
        { label: 'Skills', path: '/admin/master-data/skills', icon: Code2 },
        { label: 'Countries', path: '/admin/master-data/countries', icon: Globe },
    ];

    const isCareerHubPathActive = (path: string) => {
        if (path === '/jobmatch') {
            return (
                location.pathname.startsWith('/jobmatch') ||
                location.pathname.startsWith('/job-match')
            );
        }

        return isActive(path);
    };

    const isCareerHubActive = visibleCareerHubItems.some((item) =>
        isCareerHubPathActive(item.path),
    );

    const isMasterDataActive = masterDataItems.some((item) =>
        isActive(item.path),
    );

    const authorNavItems = [
        { label: 'Dashboard', path: '/author/resources/dashboard', icon: LayoutGrid },
        { label: 'Content Library', path: '/author/resources/posts', icon: BookOpen },
        { label: 'Articles', path: '/author/resources/articles', icon: FileText },
        { label: 'Rankings', path: '/author/resources/rankings', icon: Trophy },
        { label: 'Interviews', path: '/author/resources/interviews', icon: MessageCircleQuestion },
    ];

    const adminNavItems: NavItem[] = [
        { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutGrid },
        { label: 'Job Board', path: '/admin/jobs-dashboard', icon: Activity },
        {
            label: 'Users',
            path: '',
            icon: Users2,
            subItems: [
                { label: 'User Manage', path: '/admin/users', icon: Users2 },
                { label: 'Referral Requests', path: '/admin/referral-requests', icon: UserCheck },
                { label: 'Meetings', path: '/admin/meetings', icon: Calendar },
            ]
        },
        {
            label: 'Operations',
            path: '',
            icon: Briefcase,
            subItems: [
                { label: 'Careers', path: '/admin/careers', icon: Briefcase },
                { label: 'Approval', path: '/admin/approvals', icon: ClipboardCheck },
            ]
        },
        {
            label: 'Marketing',
            path: '',
            icon: Megaphone,
            subItems: [
                { label: 'Campaigns', path: '/admin/campaigns', icon: Megaphone },
                { label: 'Self Marketing', path: '/admin/self-marketing', icon: TrendingUp },
            ]
        },
        {
            label: 'Finance',
            path: '',
            icon: CircleDollarSign,
            subItems: [
                { label: 'Revenue', path: '/admin/finance', icon: CircleDollarSign },
                { label: 'Subscriptions', path: '/admin/subscriptions', icon: Package },
            ]
        },
    ];

    const consultantNavItems = [
        { label: 'Dashboard', path: '/consultant/profile/dashboard', icon: LayoutGrid },
        { label: 'Services', path: '/consultant/profile/expertise', icon: UserCheck },
        { label: 'Calendar', path: '/consultant/profile/calendar', icon: Calendar },
        { label: 'Availability', path: '/consultant/profile/availability', icon: Clock3 },
        { label: 'Earnings', path: '/consultant/profile/earnings', icon: Wallet },
        { label: 'Settings', path: '/consultant/profile/settings', icon: Settings },
    ];

    const recruiterNavItems = [
        { label: 'Dashboard', path: '/recruiter/dashboard', icon: LayoutGrid },
        { label: 'Jobs', path: '/jobs', icon: Briefcase },
        { label: 'Companies', path: '/companies', icon: Building2 },
    ];

    const agentNavItems = [
        { label: 'Dashboard', path: '/agent/dashboard', icon: LayoutGrid },
    ];

    const activeNavItems = isAgentRoute
        ? agentNavItems
        : isConsultantRoute
            ? consultantNavItems
            : isAdminRoute
                ? adminNavItems
                : isAuthorRoute
                    ? authorNavItems
                    : isRecruiterRoute
                        ? recruiterNavItems
                        : visibleNavItemsBefore;

    const isProfileSectionActive = visibleProfileMenuItems.some((item) =>
        isActive(item.path),
    );

    const handleLogOut = async () => {
        setIsProfileOpen(false);
        sessionStorage.removeItem('jobFilterState');
        await signOut();
        navigate('/');
    };

    const handleApplyRole = (profileType: 1 | 2 | 3, roleLabel: string) => {
        localStorage.setItem('selectedProfileType', String(profileType));
        localStorage.setItem('selectedProfileRoleName', roleLabel);
        setIsProfileOpen(false);
        setIsMenuOpen(false);
        navigate('/profile/info');
    };

    const allMobileItems = isAgentRoute
        ? agentNavItems
        : isConsultantRoute
            ? consultantNavItems
            : isAdminRoute
                ? adminNavItems
                : isAuthorRoute
                    ? authorNavItems
                    : isRecruiterRoute
                        ? recruiterNavItems
                        : [...visibleNavItemsBefore, ...visibleNavItemsAfter];

    const flatMobileItems = allMobileItems.flatMap(item => item.subItems ? item.subItems : [item]);

    useEffect(() => {
        document.body.style.overflow = isMenuOpen ? 'hidden' : 'auto';
        return () => {
            document.body.style.overflow = 'auto';
        };
    }, [isMenuOpen]);

    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth >= 1024) {
                setIsMenuOpen(false);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    return (
        <>
            <ActingAsBanner />
            {agentManaged?.isManagedByAgent && !isAdminRoute && !isAgentRoute && !isConsultantRoute && (
                <div className="bg-amber-100 text-amber-800 px-4 py-2 text-sm text-center font-medium border-b border-amber-200">
                    <span className="font-bold flex items-center justify-center gap-2">
                        <Lock className="w-4 h-4" />
                        Read-Only Mode: Your agent ({agentManaged.agentName || 'Agent'}) is currently managing your account.
                    </span>
                </div>
            )}
            <nav className="sticky top-0 z-[9999] w-full bg-white border-b border-gray-200 shadow-sm overflow-visible">
                <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-20">

                        {/* Logo */}
                        <div className="flex-shrink-0 flex items-center gap-2">
                            <Link to={
                                isAgentRoute
                                    ? '/agent/dashboard'
                                    : isConsultantRoute
                                        ? '/consultant/profile/dashboard'
                                        : isAdminRoute
                                            ? '/admin/dashboard'
                                            : isAuthorRoute
                                                ? '/author/resources/dashboard'
                                                : isRecruiterRoute
                                                    ? '/recruiter/dashboard'
                                                    : '/dashboard'
                            }>
                                <img
                                    src={logo}
                                    alt="Career Panda"
                                    className="h-8 md:h-9 lg:h-10 w-auto object-contain"
                                />
                            </Link>
                        </div>

                        {/* Desktop Navigation */}
                        <div className="hidden lg:flex flex-1 min-w-0 items-center h-full justify-end">
                            <div className="flex items-center h-full gap-0.5 xl:gap-1 lg:pr-2 overflow-visible">
                                {/* Main nav items (swapped for author routes) */}
                                {activeNavItems.map((item) => {
                                    if (item.subItems) {
                                        return <NavDropdownItem key={item.label} item={item} isActiveFunc={isActive} />;
                                    }
                                    const active = isActive(item.path);
                                    const Icon = item.icon;
                                    return (
                                        <Link
                                            key={item.label}
                                            to={item.path}
                                            className={`flex flex-col items-center justify-center min-w-[52px] lg:min-w-[56px] xl:min-w-[60px] px-2 xl:px-3 py-2 rounded-lg transition-all duration-200 group
                                    ${active ? 'text-[#059669]' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                                        >
                                            <Icon size={18} strokeWidth={active ? 2.5 : 2}
                                                className={`mb-0.5 transition-transform group-hover:scale-110 ${active ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                            />
                                            <span className={`text-[9px] xl:text-[10px] font-medium whitespace-nowrap ${active ? 'font-bold' : ''}`}>
                                                {item.label}
                                            </span>
                                        </Link>
                                    );
                                })}

                                {/* Master Data dropdown — only on admin routes */}
                                {isAdminRoute && (
                                    <div ref={masterDataRef} className="relative flex items-center h-full">
                                        <button
                                            type="button"
                                            onClick={() => setIsMasterDataOpen((prev) => !prev)}
                                            className={`flex flex-col items-center justify-center min-w-[52px] lg:min-w-[56px] xl:min-w-[60px] px-2 xl:px-3 py-2 rounded-lg transition-all duration-200 group
                                ${isMasterDataActive ? 'text-[#059669] bg-gray-50' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                                        >
                                            <div className="flex items-center gap-0.5 mb-1">
                                                <Database size={18} strokeWidth={isMasterDataActive ? 2.5 : 2}
                                                    className={`transition-transform group-hover:scale-110 ${isMasterDataActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                                />
                                                <ChevronDown size={12}
                                                    className={`transition-transform ${isMasterDataOpen ? 'rotate-180' : ''} ${isMasterDataActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                                />
                                            </div>
                                            <span className={`text-[9px] xl:text-[10px] font-medium whitespace-nowrap ${isMasterDataActive ? 'font-bold' : ''}`}>
                                                Master Data
                                            </span>
                                        </button>

                                        {isMasterDataOpen && (
                                            <div className="absolute left-0 top-[calc(100%+1px)] w-52 rounded-xl bg-white shadow-xl border border-gray-100 py-1.5 z-[9999]">
                                                {masterDataItems.map((item) => {
                                                    const Icon = item.icon;
                                                    return (
                                                        <Link
                                                            key={item.path}
                                                            to={item.path}
                                                            onClick={() => setIsMasterDataOpen(false)}
                                                            className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors text-gray-700 hover:bg-gray-50"
                                                        >
                                                            <Icon className="w-4 h-4 text-gray-600" />
                                                            {item.label}
                                                        </Link>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Career Hub dropdown — only on job-seeker routes */}
                                {!isAuthorRoute && !isAdminRoute && !isConsultantRoute && !isRecruiterRoute && !isAgentRoute && visibleCareerHubItems.length > 0 && (
                                    <div ref={careerHubRef} className="relative flex items-center h-full">
                                        <button
                                            type="button"
                                            onClick={() => setIsCareerHubOpen((prev) => !prev)}
                                            className={`flex flex-col items-center justify-center min-w-[52px] lg:min-w-[56px] xl:min-w-[60px] px-2 xl:px-3 py-2 rounded-lg transition-all duration-200 group
                                ${isCareerHubActive ? 'text-[#059669] bg-gray-50' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                                        >
                                            <div className="flex items-center gap-0.5 mb-1">
                                                <RefreshCcw size={18} strokeWidth={isCareerHubActive ? 2.5 : 2}
                                                    className={`transition-transform group-hover:scale-110 ${isCareerHubActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                                />
                                                <ChevronDown size={12}
                                                    className={`transition-transform ${isCareerHubOpen ? 'rotate-180' : ''} ${isCareerHubActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                                />
                                            </div>
                                            <span className={`text-[9px] xl:text-[10px] font-medium whitespace-nowrap ${isCareerHubActive ? 'font-bold' : ''}`}>
                                                Career Hub
                                            </span>
                                        </button>

                                        {isCareerHubOpen && (
                                            <div className="absolute left-0 top-[calc(100%+1px)] w-48 rounded-xl bg-white shadow-xl border border-gray-100 py-1.5 z-[9999]">
                                                {visibleCareerHubItems.map((item) => {
                                                    const Icon = item.icon;
                                                    return (
                                                        <Link
                                                            key={item.path}
                                                            to={item.path}
                                                            onClick={() => setIsCareerHubOpen(false)}
                                                            className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors text-gray-700 hover:bg-gray-50"
                                                        >
                                                            <Icon className="w-4 h-4 text-gray-600" />
                                                            {item.label}
                                                        </Link>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Resources dropdown — only on job-seeker routes */}
                                {!isAuthorRoute && !isAdminRoute && !isConsultantRoute && !isRecruiterRoute && !isAgentRoute && !isDelegatedAgentSession && (
                                    <div ref={resourcesRef} className="relative flex items-center h-full">
                                        <button
                                            type="button"
                                            onClick={() => setIsResourcesOpen((prev) => !prev)}
                                            className={`flex flex-col items-center justify-center min-w-[52px] lg:min-w-[56px] xl:min-w-[60px] px-2 xl:px-3 py-2 rounded-lg transition-all duration-200 group
                                ${isResourcesActive ? 'text-[#059669] bg-gray-50' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                                        >
                                            <div className="flex items-center gap-0.5 mb-1">
                                                <BookOpen size={18} strokeWidth={isResourcesActive ? 2.5 : 2}
                                                    className={`transition-transform group-hover:scale-110 ${isResourcesActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                                />
                                                <ChevronDown size={12}
                                                    className={`transition-transform ${isResourcesOpen ? 'rotate-180' : ''} ${isResourcesActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                                />
                                            </div>
                                            <span className={`text-[9px] xl:text-[10px] font-medium whitespace-nowrap ${isResourcesActive ? 'font-bold' : ''}`}>
                                                Resource
                                            </span>
                                        </button>

                                        {isResourcesOpen && (
                                            <div className="absolute left-0 top-[calc(100%+1px)] w-52 rounded-xl bg-white shadow-xl border border-gray-100 py-1.5 z-[9999]">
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
                                )}

                                {/* Items after Resources — only on job-seeker routes */}
                                {!isAuthorRoute && !isAdminRoute && !isConsultantRoute && !isRecruiterRoute && !isAgentRoute && visibleNavItemsAfter.map((item) => {
                                    const active = isActive(item.path);
                                    const Icon = item.icon;
                                    return (
                                        <Link
                                            key={item.label}
                                            to={item.path}
                                            className={`flex flex-col items-center justify-center min-w-[52px] lg:min-w-[56px] xl:min-w-[60px] px-2 xl:px-3 py-2 rounded-lg transition-all duration-200 group
                                    ${active ? 'text-[#059669]' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                                        >
                                            <Icon size={18} strokeWidth={active ? 2.5 : 2}
                                                className={`mb-0.5 transition-transform group-hover:scale-110 ${active ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                            />
                                            <span className={`text-[9px] xl:text-[10px] font-medium whitespace-nowrap ${active ? 'font-bold' : ''}`}>
                                                {item.label}
                                            </span>
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Desktop Right Side — Notification + Profile */}
                        <div className="hidden lg:flex items-center h-full gap-0.5 xl:gap-1">
                            {/* Notification — all users */}
                            <NotificationDropdown />

                            {/* Profile Dropdown */}
                            <div ref={profileRef} className="relative flex items-center h-full ml-2">
                                <button
                                    onClick={() => setIsProfileOpen(!isProfileOpen)}
                                    className={`flex flex-col items-center justify-center min-w-[52px] lg:min-w-[56px] xl:min-w-[60px] px-2 xl:px-3 py-2 rounded-lg transition-all duration-200 group
                                    ${isProfileSectionActive || isProfileOpen ? 'text-[#059669] bg-gray-50' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                                >
                                    <div className="flex items-center gap-0.5 mb-1">
                                        <User size={18} strokeWidth={isProfileSectionActive ? 2.5 : 2}
                                            className={`transition-transform group-hover:scale-110 ${isProfileSectionActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                        />
                                        <ChevronDown size={12}
                                            className={`transition-transform ${isProfileOpen ? 'rotate-180' : ''} ${isProfileSectionActive ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                        />
                                    </div>
                                    <span className={`text-[9px] xl:text-[10px] font-medium whitespace-nowrap ${isProfileSectionActive ? 'font-bold' : ''}`}>
                                        Profile
                                    </span>
                                </button>

                                {isProfileOpen && (
                                    <div className="absolute right-0 top-[calc(100%+1px)] w-52 rounded-xl bg-white shadow-xl border border-gray-100 py-1.5 z-[9999]">
                                        {visibleProfileMenuItems.map((item) => {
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
                                        {/* Admin Mode Switching */}
                                        {isAdmin && (
                                            <Link
                                                to={isAdminRoute ? '/dashboard' : '/admin/dashboard'}
                                                onClick={() => setIsProfileOpen(false)}
                                                className="flex items-center gap-3 px-4 py-2.5 text-sm text-purple-600 hover:bg-purple-50 transition-colors"
                                            >
                                                {isAdminRoute ? (
                                                    <>
                                                        <Briefcase className="w-4 h-4 text-purple-500" />
                                                        Switch to Job Seeker
                                                    </>
                                                ) : (
                                                    <>
                                                        <Shield className="w-4 h-4 text-purple-500" />
                                                        Switch to Admin Mode
                                                    </>
                                                )}
                                            </Link>
                                        )}
                                        {/* Consultant Mode Switching */}
                                        {isConsultant && !isAdminRoute && (
                                            <Link
                                                to={isConsultantRoute ? '/dashboard' : '/consultant/profile/dashboard'}
                                                onClick={() => setIsProfileOpen(false)}
                                                className="flex items-center gap-3 px-4 py-2.5 text-sm text-teal-600 hover:bg-teal-50 transition-colors"
                                            >
                                                {isConsultantRoute ? (
                                                    <>
                                                        <Briefcase className="w-4 h-4 text-teal-500" />
                                                        Switch to Job Seeker
                                                    </>
                                                ) : (
                                                    <>
                                                        <UserCheck className="w-4 h-4 text-teal-500" />
                                                        Switch to Consultant Mode
                                                    </>
                                                )}
                                            </Link>
                                        )}
                                        {/* Author Mode Switching */}
                                        {isAuthor && !isAdminRoute && (
                                            <Link
                                                to={isAuthorRoute ? '/dashboard' : '/author/resources/dashboard'}
                                                onClick={() => setIsProfileOpen(false)}
                                                className="flex items-center gap-3 px-4 py-2.5 text-sm text-emerald-600 hover:bg-emerald-50 transition-colors"
                                            >
                                                {isAuthorRoute ? (
                                                    <>
                                                        <Briefcase className="w-4 h-4 text-emerald-500" />
                                                        Switch to Job Seeker
                                                    </>
                                                ) : (
                                                    <>
                                                        <PenSquare className="w-4 h-4 text-emerald-500" />
                                                        Switch to Author Mode
                                                    </>
                                                )}
                                            </Link>
                                        )}
                                        {/* Recruiter Mode Switching */}
                                        {isRecruiter && !isAdminRoute && (
                                            <Link
                                                to={isRecruiterRoute ? '/dashboard' : '/recruiter/dashboard'}
                                                onClick={() => setIsProfileOpen(false)}
                                                className="flex items-center gap-3 px-4 py-2.5 text-sm text-cyan-700 hover:bg-cyan-50 transition-colors"
                                            >
                                                {isRecruiterRoute ? (
                                                    <>
                                                        <Briefcase className="w-4 h-4 text-cyan-600" />
                                                        Switch to Job Seeker
                                                    </>
                                                ) : (
                                                    <>
                                                        <Building2 className="w-4 h-4 text-cyan-600" />
                                                        Switch to Recruiter Mode
                                                    </>
                                                )}
                                            </Link>
                                        )}

                                        {/* Agent Mode Switching */}
                                        {isAgent && !isAdminRoute && (
                                            <Link
                                                to={isAgentRoute ? '/dashboard' : '/agent/dashboard'}
                                                onClick={() => setIsProfileOpen(false)}
                                                className="flex items-center gap-3 px-4 py-2.5 text-sm text-indigo-700 hover:bg-indigo-50 transition-colors"
                                            >
                                                {isAgentRoute ? (
                                                    <>
                                                        <Briefcase className="w-4 h-4 text-indigo-600" />
                                                        Switch to Job Seeker
                                                    </>
                                                ) : (
                                                    <>
                                                        <UserCheck className="w-4 h-4 text-indigo-600" />
                                                        Switch to Agent Mode
                                                    </>
                                                )}
                                            </Link>
                                        )}

                                        {shouldShowRoleApplyActions && (
                                            <>
                                                <div className="my-1 border-t border-gray-100" />
                                                <button
                                                    onClick={() => handleApplyRole(1, 'Consultant')}
                                                    className="hidden w-full text-left flex items-center gap-3 px-4 py-2.5 text-sm text-teal-600 hover:bg-teal-50 transition-colors"
                                                >
                                                    <UserCheck className="w-4 h-4 text-teal-500" />
                                                    Apply as Consultant
                                                </button>
                                                <button
                                                    onClick={() => handleApplyRole(2, 'Author')}
                                                    className="hidden w-full text-left flex items-center gap-3 px-4 py-2.5 text-sm text-emerald-600 hover:bg-emerald-50 transition-colors"
                                                >
                                                    <PenSquare className="w-4 h-4 text-emerald-500" />
                                                    Apply as Author
                                                </button>
                                                <button
                                                    onClick={() => handleApplyRole(3, 'Recruiter')}
                                                    className="hidden w-full text-left flex items-center gap-3 px-4 py-2.5 text-sm text-cyan-700 hover:bg-cyan-50 transition-colors"
                                                >
                                                    <Building2 className="w-4 h-4 text-cyan-600" />
                                                    Apply as Recruiter
                                                </button>
                                            </>
                                        )}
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

                    {/* Mobile Menu */}
                    {isMenuOpen && (
                        <div className="lg:hidden fixed inset-0 top-[80px] bg-white z-40 overflow-y-auto pb-20">
                            <div className="px-4 pt-2 pb-6 space-y-2">
                                {flatMobileItems.map((item) => {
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
                                <div className="mt-2 border-t border-gray-100 pt-3">
                                    <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                                        Account
                                    </div>
                                    {visibleProfileMenuItems.map((item) => (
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
                                    {/* Switch Mode — for admin, consultants and authors */}
                                    {isAdmin && (
                                        <Link
                                            to={isAdminRoute ? '/dashboard' : '/admin/dashboard'}
                                            onClick={() => setIsMenuOpen(false)}
                                            className="flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-purple-600 hover:bg-purple-50 transition-colors"
                                        >
                                            {isAdminRoute ? (
                                                <>
                                                    <Briefcase size={20} />
                                                    Switch to Job Seeker
                                                </>
                                            ) : (
                                                <>
                                                    <Shield size={20} />
                                                    Switch to Admin Mode
                                                </>
                                            )}
                                        </Link>
                                    )}
                                    {isConsultant && !isAdminRoute && (
                                        <Link
                                            to={isConsultantRoute ? '/dashboard' : '/consultant/profile/dashboard'}
                                            onClick={() => setIsMenuOpen(false)}
                                            className="flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-teal-600 hover:bg-teal-50 transition-colors"
                                        >
                                            {isConsultantRoute ? (
                                                <>
                                                    <Briefcase size={20} />
                                                    Switch to Job Seeker
                                                </>
                                            ) : (
                                                <>
                                                    <UserCheck size={20} />
                                                    Switch to Consultant Mode
                                                </>
                                            )}
                                        </Link>
                                    )}
                                    {isAuthor && !isAdminRoute && (
                                        <Link
                                            to={isAuthorRoute ? '/dashboard' : '/author/resources/dashboard'}
                                            onClick={() => setIsMenuOpen(false)}
                                            className="flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-emerald-600 hover:bg-emerald-50 transition-colors"
                                        >
                                            {isAuthorRoute ? (
                                                <>
                                                    <Briefcase size={20} />
                                                    Switch to Job Seeker
                                                </>
                                            ) : (
                                                <>
                                                    <PenSquare size={20} />
                                                    Switch to Author Mode
                                                </>
                                            )}
                                        </Link>
                                    )}
                                    {isRecruiter && !isAdminRoute && (
                                        <Link
                                            to={isRecruiterRoute ? '/dashboard' : '/recruiter/dashboard'}
                                            onClick={() => setIsMenuOpen(false)}
                                            className="flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-cyan-700 hover:bg-cyan-50 transition-colors"
                                        >
                                            {isRecruiterRoute ? (
                                                <>
                                                    <Briefcase size={20} />
                                                    Switch to Job Seeker
                                                </>
                                            ) : (
                                                <>
                                                    <Building2 size={20} />
                                                    Switch to Recruiter Mode
                                                </>
                                            )}
                                        </Link>
                                    )}

                                    {isAgent && !isAdminRoute && (
                                        <Link
                                            to={isAgentRoute ? '/dashboard' : '/agent/dashboard'}
                                            onClick={() => setIsMenuOpen(false)}
                                            className="flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-indigo-700 hover:bg-indigo-50 transition-colors"
                                        >
                                            {isAgentRoute ? (
                                                <>
                                                    <Briefcase size={20} />
                                                    Switch to Job Seeker
                                                </>
                                            ) : (
                                                <>
                                                    <UserCheck size={20} />
                                                    Switch to Agent Mode
                                                </>
                                            )}
                                        </Link>
                                    )}

                                    {shouldShowRoleApplyActions && (
                                        <>
                                            <button
                                                onClick={() => handleApplyRole(1, 'Consultant')}
                                                className="hidden w-full flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-teal-600 hover:bg-teal-50 transition-colors"
                                            >
                                                <UserCheck size={20} />
                                                Apply as Consultant
                                            </button>
                                            <button
                                                onClick={() => handleApplyRole(2, 'Author')}
                                                className="hidden w-full flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-emerald-600 hover:bg-emerald-50 transition-colors"
                                            >
                                                <PenSquare size={20} />
                                                Apply as Author
                                            </button>
                                            <button
                                                onClick={() => handleApplyRole(3, 'Recruiter')}
                                                className="hidden w-full flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-cyan-700 hover:bg-cyan-50 transition-colors"
                                            >
                                                <Building2 size={20} />
                                                Apply as Recruiter
                                            </button>
                                        </>
                                    )}
                                    <button
                                        onClick={handleLogOut}
                                        className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-red-600 hover:bg-red-50 transition-colors"
                                    >
                                        <LogOut size={20} />
                                        Log Out
                                    </button>
                                </div>

                                {/* Resources section in mobile menu — only on job-seeker routes */}
                                {!isAuthorRoute && !isAdminRoute && !isConsultantRoute && !isRecruiterRoute && !isAgentRoute && !isDelegatedAgentSession && (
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
                                    ${isActive(item.path) ? 'bg-[#ECFDF5] text-[#059669]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                                            >
                                                {item.label}
                                            </Link>
                                        ))}
                                    </div>
                                )}

                                {/* Master Data section in mobile menu — only on admin routes */}
                                {isAdminRoute && (
                                    <div className="mt-2 border-t border-gray-100 pt-3">
                                        <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                                            Master Data
                                        </div>
                                        {masterDataItems.map((item) => (
                                            <Link
                                                key={item.path}
                                                to={item.path}
                                                onClick={() => setIsMenuOpen(false)}
                                                className={`flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium transition-colors
                                ${isActive(item.path) ? 'bg-[#ECFDF5] text-[#059669]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                                            >
                                                <item.icon size={20} />
                                                {item.label}
                                            </Link>
                                        ))}
                                    </div>
                                )}

                                {/* Career Hub section in mobile menu — only on job-seeker routes */}
                                {!isAuthorRoute && !isAdminRoute && !isConsultantRoute && !isRecruiterRoute && !isAgentRoute && visibleCareerHubItems.length > 0 && (
                                    <div className="mt-2 border-t border-gray-100 pt-3">
                                        <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                                            Career Hub
                                        </div>
                                        {visibleCareerHubItems.map((item) => (
                                            <Link
                                                key={item.path}
                                                to={item.path}
                                                onClick={() => setIsMenuOpen(false)}
                                                className={`flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium transition-colors
                                ${isCareerHubPathActive(item.path) ? 'bg-[#ECFDF5] text-[#059669]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                                            >
                                                {item.label}
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </nav>
        </>
    );
}
