import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { SignedIn, SignedOut, useAuth } from '@clerk/clerk-react';
import logo from '../../assets/finallogo.png';

interface NavLinkProps {
  to: string;
  children: React.ReactNode;
}

interface NavItemProps {
  label: string;
}

export default function Navbar(): JSX.Element {
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const { signOut } = useAuth();

  useEffect(() => {
    document.body.style.overflow = isMenuOpen ? 'hidden' : 'auto';
  }, [isMenuOpen]);

  return (
    <nav className="sticky top-0 z-50 w-full h-[64px] lg:h-[80px] bg-white/80 backdrop-blur-md border-b border-[#E1E7EF]">
      <div className="max-w-[1400px] mx-auto px-4 lg:px-8 flex h-full items-center justify-between gap-4">

        {/* LEFT: LOGO — BIGGER SIZE */}
        <div className="flex-shrink-0 relative z-20 h-full flex items-center">
          <Link to="/" className="relative h-full flex items-center">
            <div className="relative h-full flex items-center">
              <img
                src={logo}
                alt="Career Panda Logo"
                className="
                  h-[200px]
                  w-auto max-w-none object-contain
                  absolute top-1/2 -translate-y-1/2 left-0
                "
              />
              {/* Spacer to reserve horizontal space */}
              <div className="w-28 lg:w-32 xl:w-36 2xl:w-40 flex-shrink-0" />
            </div>
          </Link>
        </div>

        {/* CENTER: NAV LINKS — HIDDEN ON MOBILE/TABLET, VISIBLE ON LARGE+ */}
        <div className="hidden lg:flex flex-1 justify-center items-center gap-6 2xl:gap-6 4xl:gap-6 min-w-0">
          <NavLink to="/">Home</NavLink>
          <NavItem label="AI Builder" />
          <NavLink to="/consultation">Consult</NavLink>
          <NavItem label="Resources" />
          <NavLink to="/ats-check">ATS Check</NavLink>
          <NavLink to="/blog">Blog</NavLink>
        </div>

        {/* RIGHT: ACTION BUTTONS — HIDDEN ON MOBILE/TABLET, VISIBLE ON LARGE+ */}
        <div className="hidden lg:flex items-center gap-1.5 xl:gap-3 flex-shrink-0">
          <SignedOut>
            <Link
              to="/login"
              className="
                rounded-full bg-gray-100
                px-2.5 xl:px-4 
                py-1.5 xl:py-2
                text-xs xl:text-sm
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
                flex items-center justify-center gap-1 xl:gap-2
                px-3 xl:px-5
                h-[34px] xl:h-[40px]
                border border-black bg-white
                text-xs xl:text-sm 
                font-extrabold
                shadow-[3px_3px_0_#000] xl:shadow-[5px_5px_0_#000]
                whitespace-nowrap
                transition-all
                hover:translate-x-[2px] hover:translate-y-[2px]
                hover:shadow-[2px_2px_0_#000] xl:hover:shadow-[3px_3px_0_#000]
              "
            >
              <span>Get Started</span>
              <span className="hidden xl:inline">→</span>
            </Link>
          </SignedOut>

          <SignedIn>
            <Link
              to="/dashboard"
              className="
                rounded-full bg-green-50
                px-2.5 xl:px-4 
                py-1.5 xl:py-2
                text-xs xl:text-sm
                font-medium text-green-600
                whitespace-nowrap
                hover:bg-green-100
                transition-colors
              "
            >
              Dashboard
            </Link>

            <button
              onClick={signOut}
              className="
                rounded-full bg-red-50
                px-2.5 xl:px-4 
                py-1.5 xl:py-2
                text-xs xl:text-sm
                font-medium text-red-600
                whitespace-nowrap
                hover:bg-red-100
                transition-colors
              "
            >
              Logout
            </button>

            <Link
              to="/profile"
              className="
                flex items-center justify-center gap-1
                px-3 xl:px-5
                h-[34px] xl:h-[40px]
                border border-black bg-white
                text-xs xl:text-sm 
                font-extrabold
                shadow-[3px_3px_0_#000] xl:shadow-[5px_5px_0_#000]
                whitespace-nowrap
                transition-all
                hover:translate-x-[2px] hover:translate-y-[2px]
                hover:shadow-[2px_2px_0_#000] xl:hover:shadow-[3px_3px_0_#000]
              "
            >
              <span className="hidden xl:inline">My Profile</span>
              <span className="xl:hidden">Profile</span>
              <svg className="w-3 h-3 xl:w-4 xl:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </Link>
          </SignedIn>
        </div>

        {/* RIGHT: HAMBURGER MENU — VISIBLE ONLY ON MOBILE/TABLET */}
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="lg:hidden ml-auto p-2 rounded-lg hover:bg-gray-100 transition-colors flex-shrink-0"
          aria-label="Toggle menu"
        >
          <svg className="w-6 h-6 text-[#0F1729]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {isMenuOpen
              ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />}
          </svg>
        </button>
      </div>

      {/* MOBILE/TABLET MENU — VISIBLE ONLY ON MOBILE/TABLET */}
      {isMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[64px] h-[calc(100vh-64px)] bg-white border-t shadow-xl z-50 overflow-y-auto">
          <div className="flex flex-col gap-3 p-5">
            {/* Navigation Links */}
            <Link 
              to="/" 
              className="text-base font-medium text-[#0F1729] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              Home
            </Link>
            
            <div className="text-base font-medium text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors flex items-center justify-between">
              <span>AI Resume Builder</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>

            <Link 
              to="/consultation" 
              className="text-base font-medium text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              Consultation
            </Link>

            <div className="text-base font-medium text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors flex items-center justify-between">
              <span>Resources</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>

            <Link 
              to="/ats-check" 
              className="text-base font-medium text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              ATS Score Checker
            </Link>

            <Link 
              to="/blog" 
              className="text-base font-medium text-[#65758B] py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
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
                <Link
                  to="/dashboard"
                  className="w-full text-center rounded-full bg-green-50 px-4 py-2.5 text-sm font-medium text-green-600 hover:bg-green-100 transition-colors"
                  onClick={() => setIsMenuOpen(false)}
                >
                  Dashboard
                </Link>

                <Link
                  to="/profile"
                  className="w-full flex items-center justify-center gap-2 h-[44px] border border-black bg-white text-base font-bold shadow-[4px_4px_0_#000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#000]"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <span>My Profile</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </Link>

                <button
                  onClick={() => { signOut(); setIsMenuOpen(false); }}
                  className="w-full text-center rounded-full bg-red-50 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-100 transition-colors"
                >
                  Logout
                </button>
              </SignedIn>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

/* ---------- Helpers ---------- */

function NavLink({ to, children }: NavLinkProps): JSX.Element {
  return (
    <Link
      to={to}
      className="
        text-sm lg:text-sm xl:text-base 2xl:text-lg
        font-medium text-[#65758B]
        hover:text-[#0F1729]
        whitespace-nowrap
        transition-colors
      "
    >
      {children}
    </Link>
  );
}

function NavItem({ label }: NavItemProps): JSX.Element {
  return (
    <div
      className="
        flex items-center gap-0.5
        text-sm lg:text-sm xl:text-base 2xl:text-lg
        font-medium text-[#65758B]
        hover:text-[#0F1729]
        cursor-pointer whitespace-nowrap
        transition-colors
      "
    >
      <span>{label}</span>
      <svg className="w-3.5 h-3.5 xl:w-4 xl:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </div>
  );
}