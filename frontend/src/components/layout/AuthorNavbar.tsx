import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import {
  LayoutGrid,
  BookOpen,
  FileText,
  Trophy,
  MessageSquare,
  Menu,
  X,
  Bell,
  User,
  Settings,
  LogOut,
  LayoutDashboard,
  CreditCard,
  Users2
} from 'lucide-react';
import logo from '../../assets/finallogo.png';

const navItems = [
  { label: 'Dashboard', path: '/author/resources/dashboard', icon: LayoutGrid },
  { label: 'Content Library', path: '/author/resources/posts', icon: BookOpen },
  { label: 'Articles', path: '/author/resources/articles', icon: FileText },
  { label: 'Ranking Builders', path: '/author/resources/rankings', icon: Trophy },
  { label: 'Interview Question', path: '/author/resources/interviews', icon: MessageSquare },
];

export default function AuthorNavbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const isActive = (path: string) => location.pathname === path.split('?')[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isMenuOpen ? 'hidden' : 'auto';
    return () => { document.body.style.overflow = 'auto'; };
  }, [isMenuOpen]);

  const handleSwitchToJobSeeker = () => {
    setIsProfileOpen(false);
    navigate('/dashboard');
  };

  const handleLogOut = async () => {
    setIsProfileOpen(false);
    await signOut();
    navigate('/');
  };

  return (
    <nav className="sticky top-0 z-50 w-full bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">

          {/* Logo + "for Authors" badge */}
          <div className="flex-shrink-0 flex flex-col items-start">
            <Link to="/author/resources/dashboard">
              <img src={logo} alt="Career Panda" className="h-36 md:h-40 lg:h-44 w-auto object-contain" />
            </Link>

          </div>

          {/* Desktop Nav */}
          <div className="hidden lg:flex ml-auto items-center space-x-0.5 xl:space-x-1 px-2 xl:px-4">
            {navItems.map((item) => {
              const active = isActive(item.path);
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  to={item.path}
                  className={`flex flex-col items-center justify-center px-2 xl:px-3 py-2 rounded-lg transition-all duration-200 group min-w-[70px] xl:min-w-[90px]
                  ${active ? 'text-[#059669]' : 'text-gray-500 hover:text-[#059669] hover:bg-gray-50'}`}
                >
                  <Icon
                    size={20}
                    strokeWidth={active ? 2.5 : 2}
                    className={`mb-1 transition-transform group-hover:scale-110 xl:w-5 xl:h-5
                    ${active ? 'text-[#059669]' : 'text-gray-400 group-hover:text-[#059669]'}`}
                  />
                  <span className={`text-[9px] xl:text-[10px] font-medium whitespace-nowrap text-center ${active ? 'font-bold' : ''}`}>
                    {item.label}
                  </span>
                </Link>
              );
            })}

            {/* Right side icons */}
            <div className="flex items-center ml-4 gap-2">
              <button className="relative p-2 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 transition">
                <Bell size={18} />
                <span className="absolute top-1 right-1 w-2 h-2 bg-[#059669] rounded-full" />
              </button>

              {/* Profile dropdown */}
              <div ref={profileRef} className="relative">
                <button
                  onClick={() => setIsProfileOpen((prev) => !prev)}
                  className="w-9 h-9 rounded-full bg-[#059669] text-white flex items-center justify-center font-semibold text-sm hover:bg-[#047857] transition"
                >
                  <User size={16} />
                </button>

                {isProfileOpen && (
                  <div className="absolute right-0 top-full mt-2 w-52 rounded-xl bg-white shadow-xl border border-gray-100 py-1.5 z-[100]">
                    <Link
                      to="/author/resources/profile"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-[#059669] font-semibold hover:bg-gray-50 transition-colors"
                    >
                      <User size={15} className="text-[#059669]" />
                      Author Profile
                    </Link>
                    <div className="my-1 border-t border-gray-100" />
                    <Link
                      to="/author/resources/profile"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <Settings size={15} className="text-gray-500" />
                      Author Settings
                    </Link>
                    <button
                      onClick={handleSwitchToJobSeeker}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <LayoutDashboard size={15} className="text-gray-500" />
                      Switch Mode
                    </button>
                    <div className="my-1 border-t border-gray-100" />
                    <Link
                      to="/billing"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <CreditCard size={15} className="text-gray-500" />
                      Billing
                    </Link>
                    <Link
                      to="/referrals"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <Users2 size={15} className="text-gray-500" />
                      Referrals
                    </Link>
                    <div className="my-1 border-t border-gray-100" />
                    <button
                      onClick={handleLogOut}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut size={15} className="text-red-500" />
                      Log Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile toggle */}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="lg:hidden ml-auto p-2 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100"
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {isMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-[80px] bg-white z-40 overflow-y-auto pb-20">
          <div className="px-4 pt-2 pb-6 space-y-1">
            {navItems.map((item) => {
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
            <div className="mt-2 border-t border-gray-100 pt-3 space-y-1">
              <Link
                to="/author/resources/profile"
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-[#059669] hover:bg-[#ECFDF5] transition-colors"
              >
                <User size={20} />
                Author Profile
              </Link>
              <Link
                to="/author/resources/profile"
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-gray-600 hover:bg-gray-50 transition-colors"
              >
                <Settings size={20} />
                Author Settings
              </Link>
              <button
                onClick={() => { setIsMenuOpen(false); navigate('/dashboard'); }}
                className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-gray-600 hover:bg-gray-50 transition-colors"
              >
                <LayoutDashboard size={20} />
                Switch Mode
              </button>
              <div className="my-1 border-t border-gray-100" />
              <Link
                to="/billing"
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-gray-600 hover:bg-gray-50 transition-colors"
              >
                <CreditCard size={20} />
                Billing
              </Link>
              <Link
                to="/referrals"
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-gray-600 hover:bg-gray-50 transition-colors"
              >
                <Users2 size={20} />
                Referrals
              </Link>
              <button
                onClick={handleLogOut}
                className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-base font-medium text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut size={20} />
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
