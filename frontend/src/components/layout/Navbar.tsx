import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SignedIn, SignedOut, useAuth, useUser } from '@clerk/clerk-react';
import logo from '../../assets/CareerPanda-final-logo.png';

interface NavLinkProps {
  to: string;
  children: React.ReactNode;
  requiresAuth?: boolean;
}

interface ProtectedNavLinkProps {
  to: string;
  children: React.ReactNode;
}

export default function Navbar(): React.JSX.Element {
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const { signOut } = useAuth();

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
    <nav className="sticky top-0 z-50 w-full h-[64px] lg:h-[80px] xl:h-[90px] 2xl:h-[100px] bg-white border-b border-[#E1E7EF]">
      <div className="max-w-[1400px] xl:max-w-[1800px] 2xl:max-w-[2200px] mx-auto px-4 sm:px-5 lg:px-8 xl:px-12 2xl:px-16 flex h-full items-center justify-between gap-3 lg:gap-4 xl:gap-5 2xl:gap-8">

        {/* LEFT: LOGO */}
        <div className="flex-shrink-0 relative z-20">
          <Link to="/" className="flex items-center">
            <img
              src={logo}
              alt="Career Panda Logo"
              className="h-8 md:h-9 xl:h-10 w-auto object-contain"
            />
          </Link>
        </div>

        {/* CENTER: NAV LINKS — HIDDEN ON MOBILE/TABLET, VISIBLE ON LARGE+ */}
        <div className="hidden lg:flex flex-1 justify-center items-center gap-2 lg:gap-3 xl:gap-4 2xl:gap-6 min-w-0">
          <NavLink to="/">Home</NavLink>
          <NavLink to="/ai-resume-builder">AI Resume Builder</NavLink>
          <NavLink to="/consultation-landing">Consultation</NavLink>
          <NavLink to="/resources-landing">Resources</NavLink>
          <NavLink to="/events">Events</NavLink>
          <NavLink to="/ats-score-checker">ATS Score Checker</NavLink>
          <NavLink to="/blog">Blog</NavLink>
        </div>

        {/* RIGHT: ACTION BUTTONS — HIDDEN ON MOBILE/TABLET, VISIBLE ON LARGE+ */}
        <div className="hidden lg:flex items-center gap-2 lg:gap-2 xl:gap-2.5 2xl:gap-4 flex-shrink-0">
          <SignedOut>
            <Link
              to="/login"
              className="
                rounded-full bg-gray-100
                px-3 lg:px-3 xl:px-4 2xl:px-6
                py-2 lg:py-2 xl:py-2.5 2xl:py-3
                text-sm xl:text-sm 2xl:text-lg
                font-medium hover:bg-gray-200
                whitespace-nowrap
                transition-colors
              "
            >
              Login
            </Link>

            <Link
              to="/register"
              className="
                flex items-center justify-center gap-2
                px-4 lg:px-4 xl:px-5 2xl:px-8
                h-[38px] lg:h-[40px] xl:h-[44px] 2xl:h-[50px]
                border border-black bg-white
                text-sm xl:text-sm 2xl:text-lg
                font-extrabold
                shadow-[4px_4px_0_#000] xl:shadow-[5px_5px_0_#000] 2xl:shadow-[6px_6px_0_#000]
                whitespace-nowrap
                transition-all
                hover:translate-x-[2px] hover:translate-y-[2px]
                hover:shadow-[2px_2px_0_#000] xl:hover:shadow-[3px_3px_0_#000]
              "
            >
              <span>Get Started</span>
              <span>→</span>
            </Link>
          </SignedOut>

          <SignedIn>
            <button
              onClick={() => {
                sessionStorage.removeItem('jobFilterState');
                signOut();
              }}
              className="
                rounded-full bg-red-50
                px-3 lg:px-3 xl:px-4 2xl:px-6
                py-2 lg:py-2 xl:py-2.5 2xl:py-3
                text-sm xl:text-sm 2xl:text-lg
                font-medium text-red-600
                whitespace-nowrap
                hover:bg-red-100
                transition-colors
              "
            >
              Logout
            </button>

            <Link
              to="/dashboard"
              className="
                flex items-center justify-center gap-2
                px-4 lg:px-4 xl:px-5 2xl:px-8
                h-[38px] lg:h-[40px] xl:h-[44px] 2xl:h-[50px]
                border border-black bg-white
                text-sm xl:text-sm 2xl:text-lg
                font-extrabold
                shadow-[4px_4px_0_#000] xl:shadow-[5px_5px_0_#000] 2xl:shadow-[6px_6px_0_#000]
                whitespace-nowrap
                transition-all
                hover:translate-x-[2px] hover:translate-y-[2px]
                hover:shadow-[2px_2px_0_#000] xl:hover:shadow-[3px_3px_0_#000]
              "
            >
              <span>Dashboard</span>
              <svg className="w-4 h-4 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
            </Link>
          </SignedIn>
        </div>

        {/* RIGHT: HAMBURGER MENU — VISIBLE ONLY ON MOBILE/TABLET */}
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="lg:hidden ml-auto p-2 rounded-lg hover:bg-gray-100 transition-colors flex-shrink-0"
          aria-label="Toggle menu"
          aria-expanded={isMenuOpen}
        >
          <svg className="w-6 h-6 text-[#0F1729]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {isMenuOpen
              ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />}
          </svg>
        </button>
      </div>

      {/* MOBILE/TABLET MENU — VISIBLE ONLY BELOW LG */}
      {isMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[64px] h-[calc(100vh-64px)] bg-white border-t shadow-xl z-50 overflow-y-auto">
          <div className="flex flex-col gap-3 p-5">
            {/* Navigation Links */}
            <Link
              to="/"
              className="font-jakarta text-[16px] font-medium leading-[20px] tracking-normal text-[#0F1729] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              Home
            </Link>

            <Link
              to="/ai-resume-builder"
              className="font-jakarta text-[16px] font-medium leading-[20px] tracking-normal text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              AI Resume Builder
            </Link>

            <Link
              to="/consultation-landing"
              className="font-jakarta text-[16px] font-medium leading-[20px] tracking-normal text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              Consultation
            </Link>

            <Link
              to="/resources-landing"
              className="font-jakarta text-[16px] font-medium leading-[20px] tracking-normal text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              Resources
            </Link>

            <Link
              to="/events"
              className="font-jakarta text-[16px] font-medium leading-[20px] tracking-normal text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              Events
            </Link>

            <Link
              to="/ats-score-checker"
              className="font-jakarta text-[16px] font-medium leading-[20px] tracking-normal text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              ATS Score Checker
            </Link>

            <Link
              to="/blog"
              className="font-jakarta text-[16px] font-medium leading-[20px] tracking-normal text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              Blog
            </Link>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2.5 mt-4 pt-4 border-t border-gray-100">
              <SignedOut>
                <Link
                  to="/login"
                  className="w-full text-center rounded-full bg-gray-100 px-4 py-2.5 text-sm font-medium hover:bg-gray-200 transition-colors"
                  onClick={() => setIsMenuOpen(false)}
                >
                  Login
                </Link>

                <Link
                  to="/register"
                  className="w-full flex items-center justify-center gap-2 h-[44px] border border-black bg-white text-base font-bold shadow-[4px_4px_0_#000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#000]"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <span>Get Started</span>
                  <span>→</span>
                </Link>
              </SignedOut>

              <SignedIn>
                <button
                  onClick={() => { 
                    sessionStorage.removeItem('jobFilterState');
                    signOut(); 
                    setIsMenuOpen(false); 
                  }}
                  className="w-full text-center rounded-full bg-red-50 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-100 transition-colors"
                >
                  Logout
                </button>

                <Link
                  to="/dashboard"
                  className="w-full flex items-center justify-center gap-2 h-[44px] border border-black bg-white text-base font-bold shadow-[4px_4px_0_#000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#000]"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <span>Dashboard</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                  </svg>
                </Link>
              </SignedIn>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

/* ---------- Helpers ---------- */

function NavLink({ to, children }: NavLinkProps): React.JSX.Element {
  return (
    <Link
      to={to}
      className="
        font-jakarta text-[13px] xl:text-[14px] 2xl:text-[16px] font-medium leading-[20px] tracking-normal
        text-[#65758B]
        hover:text-[#0F1729]
        whitespace-nowrap
        transition-colors
      "
    >
      {children}
    </Link>
  );
}

function ProtectedNavLink({ to, children }: ProtectedNavLinkProps): React.JSX.Element {
  const { isSignedIn } = useAuth();
  const navigate = useNavigate();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isSignedIn) {
      e.preventDefault();
      navigate(`/login?redirect=${encodeURIComponent(to)}`);
    }
  };

  return (
    <Link
      to={to}
      onClick={handleClick}
      className="
        font-jakarta text-[13px] xl:text-[14px] 2xl:text-[16px] font-medium leading-[20px] tracking-normal
        text-[#65758B]
        hover:text-[#0F1729]
        whitespace-nowrap
        transition-colors
      "
    >
      {children}
    </Link>
  );
}

interface ProtectedMobileNavLinkProps {
  to: string;
  children: React.ReactNode;
  onClick?: () => void;
}

function ProtectedMobileNavLink({ to, children, onClick }: ProtectedMobileNavLinkProps): React.JSX.Element {
  const { isSignedIn } = useAuth();
  const navigate = useNavigate();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isSignedIn) {
      e.preventDefault();
      navigate(`/login?redirect=${encodeURIComponent(to)}`);
    }
    onClick?.();
  };

  return (
    <Link
      to={to}
      onClick={handleClick}
      className="font-jakarta text-[16px] font-medium leading-[20px] tracking-normal text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
    >
      {children}
    </Link>
  );
}