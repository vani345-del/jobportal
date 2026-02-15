import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

import {
    LayoutGrid,
    Briefcase,
    ClipboardCheck,
    Building2,
    FileText,
    LifeBuoy,
    MessageCircleQuestion,
    BookOpen,
    Star,
    Bell,
    User,
    Menu,
    X
} from 'lucide-react';
import logo from '../../assets/finallogo.png';

export default function DashboardNavbar() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const location = useLocation();
    const isActive = (path: string) => location.pathname === path;

    // Navigation Items matching the Figma Screenshot/User Request
    const navItems = [
        { label: 'Dashboard', path: '/dashboard', icon: LayoutGrid },
        { label: 'Jobs', path: '/jobs', icon: Briefcase },
        { label: 'My Jobs', path: '/my-jobs', icon: ClipboardCheck },
        { label: 'Companies', path: '/companies', icon: Building2 },
        { label: 'AI Resume Builder', path: '/ats-check', icon: FileText }, // Using existing route if possible
        { label: 'Career Hub', path: '/career-hub', icon: LifeBuoy },
        { label: 'Consultation', path: '/consultation', icon: MessageCircleQuestion },
        { label: 'Resource', path: '/resources', icon: BookOpen },
        { label: 'Success Stories', path: '/success-stories', icon: Star },
        { label: 'Notification', path: '/notifications', icon: Bell },
        { label: 'Profile', path: '/profile', icon: User },
    ];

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
                    <div className="hidden lg:flex ml-auto items-center space-x-0.5 xl:space-x-1 px-2 xl:px-4 overflow-x-auto no-scrollbar">
                        {navItems.map((item) => {
                            const active = isActive(item.path);
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.label}
                                    to={item.path}
                                    className={`
                    flex flex-col items-center justify-center px-1.5 xl:px-3 py-2 rounded-lg transition-all duration-200 group min-w-[65px] xl:min-w-[80px]
                    ${active
                                            ? 'text-[#059669]'
                                            : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'
                                        }
                  `}
                                >
                                    <Icon
                                        size={20}
                                        strokeWidth={active ? 2.5 : 2}
                                        className={`mb-1 transition-transform group-hover:scale-110 xl:w-6 xl:h-6 ${active ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                                    />
                                    <span className={`text-[9px] xl:text-[11px] font-medium whitespace-nowrap ${active ? 'font-bold' : ''}`}>
                                        {item.label}
                                    </span>
                                    {/* Active Indicator Dot */}
                                    {active && (
                                        <div className="hidden absolute bottom-0 w-1 h-1 bg-[#059669] rounded-full"></div>
                                    )}
                                </Link>
                            );
                        })}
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
                        {navItems.map((item) => {
                            const active = isActive(item.path);
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.label}
                                    to={item.path}
                                    onClick={() => setIsMenuOpen(false)}
                                    className={`
                    flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium transition-colors
                    ${active
                                            ? 'bg-[#ECFDF5] text-[#059669]'
                                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                        }
                  `}
                                >
                                    <Icon size={20} />
                                    {item.label}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            )}
        </nav>
    );
}

