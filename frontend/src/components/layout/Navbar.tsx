import { useState } from 'react';
import { Link } from 'react-router-dom';
import logo from '../../assets/logo.png';

export default function Navbar() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    return (
        <nav
            className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-[#E1E7EF]"
            style={{ height: '85px' }}
        >
            <div className="mx-auto flex h-full w-full max-w-[1800px] items-center justify-between px-3 md:px-2 lg:px-2">
                {/* 1. Left Side: Logo */}
                <div className="flex flex-1 items-center justify-start">
                    <Link to="/">
                        <img src={logo} alt="Career Panda Logo" className="h-[200px] w-auto md:h-[300px] lg:h-auto lg:w-[340px] object-contain" />
                    </Link>
                </div>

                {/* 2. Center: Desktop Links */}
                <div className="hidden lg:flex items-center justify-center gap-6 xl:gap-8 whitespace-nowrap mr-16">
                    <Link to="/" className="text-base font-medium text-[#0F1729] hover:text-[#2463EB] transition-colors">
                        Home
                    </Link>
                    <div className="group relative flex items-center cursor-pointer gap-1 text-base font-medium text-[#65758B] hover:text-[#0F1729] transition-colors">
                        <span>AI Resume Builder</span>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                    </div>
                    <Link to="/consultation" className="text-base font-medium text-[#65758B] hover:text-[#0F1729] transition-colors">
                        Consultation
                    </Link>
                    <div className="group relative flex items-center cursor-pointer gap-1 text-base font-medium text-[#65758B] hover:text-[#0F1729] transition-colors">
                        <span>Resources</span>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                    </div>
                    <Link to="/ats-check" className="text-base font-medium text-[#65758B] hover:text-[#0F1729] transition-colors">
                        ATS Score Checker
                    </Link>
                    <Link to="/blog" className="text-base font-medium text-[#65758B] hover:text-[#0F1729] transition-colors">
                        Blog
                    </Link>
                </div>

                {/* 3. Right Side: Actions & Mobile Toggle */}
                <div className="flex flex-1 items-center justify-end gap-4">
                    <div className="hidden items-center lg:gap-2 xl:gap-4 lg:flex shrink-0">
                        <Link
                            to="/login"
                            className="flex items-center gap-2 rounded-full bg-[#F3F4F6] lg:px-3 xl:px-5 py-2.5 lg:text-sm xl:text-base font-medium text-[#0F1729] transition hover:bg-gray-200"
                        >
                            <span>Login</span>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                        </Link>
                        <Link
                            to="/register"
                            className="flex lg:w-[150px] xl:w-[173px] h-[40px] items-center justify-center gap-[10px] border border-black bg-white lg:text-[16px] xl:text-[18px] font-bold leading-[28px] text-[#0F1729] shadow-[5px_5px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000]"
                        >
                            <span>Get Started</span>
                            <svg className="lg:w-4 lg:h-4 xl:w-5 xl:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                        </Link>
                    </div>

                    {/* Mobile Menu Button - Visible lg-, hidden lg+ */}
                    <button
                        className="flex p-2 lg:hidden text-[#0F1729]"
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        aria-label="Toggle menu"
                    >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            {isMenuOpen ? (
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                            ) : (
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                            )}
                        </svg>
                    </button>
                </div>
            </div>

            {/* Mobile Menu Dropdown */}
            {isMenuOpen && (
                <div className="absolute top-[85px] left-0 w-full border-t border-gray-100 bg-white shadow-xl lg:hidden">
                    <div className="flex flex-col p-5 gap-4 max-h-[calc(100vh-85px)] overflow-y-auto">
                        <Link to="/" className="text-lg font-medium text-[#0F1729]" onClick={() => setIsMenuOpen(false)}>
                            Home
                        </Link>
                        <div className="flex items-center justify-between text-lg font-medium text-[#65758B]">
                            <span>AI Resume Builder</span>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                        </div>
                        <Link to="/consultation" className="text-lg font-medium text-[#65758B]" onClick={() => setIsMenuOpen(false)}>
                            Consultation
                        </Link>
                        <div className="flex items-center justify-between text-lg font-medium text-[#65758B]">
                            <span>Resources</span>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                        </div>
                        <Link to="/ats-check" className="text-lg font-medium text-[#65758B]" onClick={() => setIsMenuOpen(false)}>
                            ATS Score Checker
                        </Link>
                        <Link to="/blog" className="text-lg font-medium text-[#65758B]" onClick={() => setIsMenuOpen(false)}>
                            Blog
                        </Link>

                        <div className="mt-4 flex flex-col gap-3 border-t border-gray-100 pt-4">
                            <Link to="/login" className="flex items-center justify-between text-lg font-medium text-[#0F1729]" onClick={() => setIsMenuOpen(false)}>
                                <span>Login</span>
                            </Link>
                            <Link
                                to="/register"
                                className="flex w-full h-[40px] items-center justify-center gap-[10px] border border-black bg-white text-[18px] font-bold leading-[28px] text-[#0F1729] shadow-[5px_5px_0px_0px_#000000] transition-all hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-[2px_2px_0px_0px_#000000]"
                                onClick={() => setIsMenuOpen(false)}
                            >
                                <span>Get Started</span>
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </nav>
    );
}
