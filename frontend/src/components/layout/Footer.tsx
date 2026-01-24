import logo from '../../assets/homepage/whitelogo.png';

export default function Footer() {
    return (
        <footer className="w-full bg-[#1A1A1A] text-white pt-16 pb-8 px-4 md:px-8">
            <div className="mx-auto max-w-[1240px]">
                {/* Top Section: Logo & Newsletter */}
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-10 mb-12">
                    {/* Brand Info */}
                    <div className="max-w-md">
                        <img src={logo} alt="CareerPanda" className="h-12 w-auto mb-6 object-contain" />
                        <p className="text-[#9CA3AF] text-base md:text-lg">
                            Grow your network fast 💼 on AI-powered<br className="hidden md:block" /> career platforms."
                        </p>
                    </div>

                    {/* Newsletter */}
                    <div className="w-full lg:w-auto flex flex-col gap-3">
                        <label className="text-[10px] md:text-xs font-bold tracking-[0.2em] text-[#9CA3AF] uppercase">NEWSLETTER</label>
                        <div className="flex flex-col sm:flex-row gap-4">
                            <input
                                type="email"
                                placeholder="Enter your email address"
                                className="bg-white text-gray-900 px-4 py-3 rounded-md w-full sm:min-w-[320px] outline-none text-sm placeholder:text-gray-400"
                            />
                            <button className="bg-[#4D8C16] hover:bg-[#3f7512] text-white font-bold text-sm px-6 py-3 rounded-md transition-colors shadow-lg whitespace-nowrap">
                                Subscribe Now
                            </button>
                        </div>
                    </div>
                </div>

                {/* Divider Line */}
                <hr className="border-[#333333] mb-12" />

                {/* Links Grid */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-8 mb-16">
                    {/* About Column (Spans full on mobile, 4 cols on desktop) */}
                    <div className="col-span-1 md:col-span-12 lg:col-span-4 pr-0 lg:pr-12">
                        <h4 className="font-bold text-base text-white mb-6">About CareerPanda</h4>
                        <p className="text-[#9CA3AF] text-xs leading-relaxed mb-8">
                            Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam dictum aliquet accumsan porta lectus ridiculus in mattis. Netus sodales in volutpat ullamcorper amet adipiscing fermentum.
                        </p>
                        {/* Social Icons */}
                        <div className="flex gap-5">
                            <a href="#" className="text-white hover:text-[#4D8C16] transition-colors">
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z" /></svg>
                            </a>
                            <a href="#" className="text-white hover:text-[#4D8C16] transition-colors">
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M9 8h-3v4h3v12h5v-12h3.642l.358-4h-4v-1.667c0-.955.192-1.333 1.115-1.333h2.885v-5h-3.808c-3.596 0-5.192 1.583-5.192 4.615v3.385z" /></svg>
                            </a>
                            <a href="#" className="text-white hover:text-[#4D8C16] transition-colors">
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" /></svg>
                            </a>
                            <a href="#" className="text-white hover:text-[#4D8C16] transition-colors">
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" /></svg>
                            </a>
                        </div>
                    </div>

                    {/* Links Columns (2 cols per row on mobile, 2 cols each on desktop) */}
                    <div className="col-span-1 md:col-span-12 lg:col-span-8 grid grid-cols-2 md:grid-cols-4 gap-8">
                        {/* Product */}
                        <div>
                            <h4 className="font-bold text-sm text-white mb-4 md:mb-6">Product</h4>
                            <ul className="space-y-3 text-xs text-[#9CA3AF]">
                                <li><a href="#" className="hover:text-white transition-colors">Resume Builder</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">ATS Score Checker</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">Job Matching</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">Consultations</a></li>
                            </ul>
                        </div>

                        {/* Resources */}
                        <div>
                            <h4 className="font-bold text-sm text-white mb-4 md:mb-6">Resources</h4>
                            <ul className="space-y-3 text-xs text-[#9CA3AF]">
                                <li><a href="#" className="hover:text-white transition-colors">Blog</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">Career Guides</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">Visa Resources</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">Interview Tips</a></li>
                            </ul>
                        </div>

                        {/* Company */}
                        <div>
                            <h4 className="font-bold text-sm text-white mb-4 md:mb-6">Company</h4>
                            <ul className="space-y-3 text-xs text-[#9CA3AF]">
                                <li><a href="#" className="hover:text-white transition-colors">About Us</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">Careers</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">Press</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">Contact</a></li>
                            </ul>
                        </div>

                        {/* Legal */}
                        <div>
                            <h4 className="font-bold text-sm text-white mb-4 md:mb-6">Legal</h4>
                            <ul className="space-y-3 text-xs text-[#9CA3AF]">
                                <li><a href="#" className="hover:text-white transition-colors">Privacy Policy</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">Terms of Service</a></li>
                                <li><a href="#" className="hover:text-white transition-colors">Cookie Policy</a></li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Copyright */}
                <div className="text-center text-[#9CA3AF] text-xs pt-8 border-t border-transparent">
                    © 2025 Careerpanda. All rights reserved.
                </div>
            </div>
        </footer>
    );
}
