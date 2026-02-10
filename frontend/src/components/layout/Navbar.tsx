import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SignedIn, SignedOut, useAuth, UserButton } from '@clerk/clerk-react';
import logo from '../../assets/finallogo.png';
import {
  LayoutGrid,
  Briefcase,
  ClipboardCheck,
  Building2,
  FileText,
  LifeBuoy,
  MessageSquare,
  File,
  BookOpen,
  Bell,
  User,
  Menu,
  X,
  ChevronDown
} from 'lucide-react';

interface NavLinkProps {
  to: string;
  children: React.ReactNode;
}

interface NavItemProps {
  label: string;
  icon?: React.ReactNode;
}

export default function Navbar(): React.JSX.Element {
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const { signOut } = useAuth();
  const location = useLocation();

  // Check if we are on a dashboard/app page
  // We treat these pages as "Job Seeker" pages that need the specific navbar
  const isAppPage = location.pathname.startsWith('/dashboard') ||
    location.pathname.startsWith('/profile') ||
    location.pathname.startsWith('/jobs') ||
    location.pathname.startsWith('/my-jobs') ||
    location.pathname.startsWith('/companies') ||
    location.pathname.startsWith('/resume-builder') ||
    location.pathname.startsWith('/career-hub') ||
    location.pathname.startsWith('/success-stories');

  useEffect(() => {
    document.body.style.overflow = isMenuOpen ? 'hidden' : 'auto';
  }, [isMenuOpen]);

  // Render different navbars based on context
  if (isAppPage) {
    return <JobSeekerNavbar />;
  }

  // Default Public Navbar
  return <PublicNavbar isMenuOpen={isMenuOpen} setIsMenuOpen={setIsMenuOpen} signOut={signOut} />;
}

// --- JOB SEEKER NAVBAR (DASHBOARD) ---
// Matches the specific screenshot design provided by the user
function JobSeekerNavbar() {
  const location = useLocation();
  const currentPage = location.pathname;

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: <LayoutGrid size={20} /> },
    { label: 'Jobs', path: '/jobs', icon: <Briefcase size={20} /> },
    { label: 'My Jobs', path: '/my-jobs', icon: <ClipboardCheck size={20} /> },
    { label: 'Companies', path: '/companies', icon: <Building2 size={20} /> },
    { label: 'AI Resume Builder', path: '/resume-builder', icon: <FileText size={20} /> },
    { label: 'Career Hub', path: '/career-hub', icon: <LifeBuoy size={20} /> },
    { label: 'Consultation', path: '/consultation', icon: <MessageSquare size={20} /> },
    { label: 'Resource', path: '/resources', icon: <File size={20} /> },
    { label: 'Success Stories', path: '/success-stories', icon: <BookOpen size={20} /> },
    { label: 'Notification', path: '/notifications', icon: <Bell size={20} /> },
    { label: 'Profile', path: '/profile', icon: <User size={20} /> },
  ];

  return (
    <nav className="sticky top-0 z-50 w-full bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-[1920px] mx-auto px-4 lg:px-6">
        <div className="flex items-center justify-between h-[80px]">

          {/* LEFT: Logo */}
          <div className="flex-shrink-0 flex items-center relative z-20">
            <Link to="/dashboard">
              <img
                src={logo}
                alt="Career Panda"
                className="h-28 md:h-32 lg:h-40 xl:h-48 2xl:h-56 w-auto object-contain"
              />
            </Link>
          </div>

          {/* RIGHT: Nav Items */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const isActive = currentPage === item.path;
              return (
                <Link
                  key={item.label}
                  to={item.path}
                  className={`
                                        flex flex-col items-center justify-center gap-1.5 px-3 py-2 min-w-[80px]
                                        transition-colors duration-200 group
                                        ${isActive ? 'text-[#059669]' : 'text-gray-500 hover:text-[#059669]'}
                                    `}
                >
                  <div className={`
                                        p-1 rounded-lg transition-all
                                        ${isActive ? 'bg-green-50' : 'group-hover:bg-gray-50'}
                                    `}>
                    {item.icon}
                  </div>
                  <span className="text-[10px] xl:text-xs font-medium whitespace-nowrap">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}

// --- PUBLIC NAVBAR ---
function PublicNavbar({ isMenuOpen, setIsMenuOpen, signOut }: any) {
  return (
    <nav className="sticky top-0 z-50 w-full h-[64px] lg:h-[80px] xl:h-[90px] 2xl:h-[100px] bg-white/80 backdrop-blur-md border-b border-[#E1E7EF]">
      <div className="max-w-[1400px] xl:max-w-[1800px] 2xl:max-w-[2200px] mx-auto px-4 lg:px-8 xl:px-12 2xl:px-16 flex h-full items-center justify-between gap-4 xl:gap-6 2xl:gap-8">

        {/* 1. Left: Logo */}
        <div className="flex-shrink-0 relative z-20">
          <Link to="/" className="flex items-center">
            <img
              src={logo}
              alt="Career Panda Logo"
              className="h-36 md:h-40 lg:h-48 xl:h-56 2xl:h-64 w-auto object-contain"
            />
          </Link>
        </div>

        {/* 2. Center: Navigation Links */}
        <div className="hidden lg:flex flex-1 justify-center items-center gap-6 xl:gap-8 2xl:gap-10 min-w-0">
          <NavLink to="/">Home</NavLink>
          <NavItem label="AI Builder" />
          <NavLink to="/consultation">Consult</NavLink>
          <NavItem label="Resources" />
          <NavLink to="/ats-check">ATS Check</NavLink>
          <NavLink to="/blog">Blog</NavLink>
        </div>

        {/* 3. Right: Action Buttons */}
        <div className="hidden lg:flex items-center gap-3 xl:gap-4 2xl:gap-5 flex-shrink-0">
          <SignedOut>
            <Link
              to="/login"
              className="text-gray-600 font-bold hover:text-black transition-colors px-4 py-2"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="
                                flex items-center justify-center gap-2
                                px-5 xl:px-7 2xl:px-8
                                h-[44px] xl:h-[50px] 2xl:h-[56px]
                                border-2 border-black bg-white
                                text-base xl:text-lg 2xl:text-xl
                                font-bold text-black
                                shadow-[4px_4px_0_#000]
                                hover:shadow-[2px_2px_0_#000] hover:translate-x-[2px] hover:translate-y-[2px]
                                transition-all
                                rounded-lg
                            "
            >
              <span>Get Started</span>
              <span className="text-xl">→</span>
            </Link>
          </SignedOut>

          <SignedIn>
            <Link
              to="/dashboard"
              className="
                                flex items-center gap-2
                                px-5 py-2.5
                                bg-[#0F1729] text-white
                                rounded-full font-bold
                                hover:bg-black transition-colors shadow-lg
                            "
            >
              <LayoutGrid size={18} />
              Go to Dashboard
            </Link>
            <UserButton afterSignOutUrl="/" />
          </SignedIn>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="lg:hidden p-2 text-gray-700"
        >
          {isMenuOpen ? <X size={28} /> : <Menu size={28} />}
        </button>
      </div>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-[64px] bg-white z-40 overflow-y-auto p-6">
          <div className="flex flex-col gap-6 text-center">
            <Link to="/" className="text-xl font-bold text-gray-800" onClick={() => setIsMenuOpen(false)}>Home</Link>
            <Link to="/consultation" className="text-xl font-bold text-gray-800" onClick={() => setIsMenuOpen(false)}>Consultation</Link>
            <Link to="/ats-check" className="text-xl font-bold text-gray-800" onClick={() => setIsMenuOpen(false)}>ATS Check</Link>
            <Link to="/blog" className="text-xl font-bold text-gray-800" onClick={() => setIsMenuOpen(false)}>Blog</Link>

            <div className="h-px bg-gray-100 my-2"></div>

            <SignedOut>
              <Link to="/login" className="text-xl font-bold text-gray-600" onClick={() => setIsMenuOpen(false)}>Login</Link>
              <Link to="/register" className="bg-black text-white py-3 rounded-lg font-bold text-lg" onClick={() => setIsMenuOpen(false)}>Get Started</Link>
            </SignedOut>

            <SignedIn>
              <Link to="/dashboard" className="bg-[#059669] text-white py-3 rounded-lg font-bold text-lg" onClick={() => setIsMenuOpen(false)}>Go to Dashboard</Link>
              <button onClick={() => signOut()} className="text-red-600 font-bold">Logout</button>
            </SignedIn>
          </div>
        </div>
      )}
    </nav>
  );
}

// --- HELPERS ---

function NavLink({ to, children }: NavLinkProps): React.JSX.Element {
  return (
    <Link
      to={to}
      className="
        text-sm xl:text-base 2xl:text-lg
        font-bold text-[#4B5563]
        hover:text-[#0F1729]
        whitespace-nowrap
        transition-colors
      "
    >
      {children}
    </Link>
  );
}

function NavItem({ label }: NavItemProps): React.JSX.Element {
  return (
    <div
      className="
        flex items-center gap-1
        text-sm xl:text-base 2xl:text-lg
        font-bold text-[#4B5563]
        hover:text-[#0F1729]
        cursor-pointer whitespace-nowrap
        transition-colors
      "
    >
      <span>{label}</span>
      <ChevronDown size={14} strokeWidth={3} />
    </div>
  );
}