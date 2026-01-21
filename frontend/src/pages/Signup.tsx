
import { Link } from 'react-router-dom';

export default function Signup() {
    return (
        <div className="flex min-h-[calc(100vh-85px)] items-center justify-center bg-[#f8f9fa] px-4 py-8">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-gray-100/50">
                <h2 className="mb-2 text-center text-2xl font-bold text-[#0F1729]">Create Account</h2>
                <p className="mb-6 text-center text-sm text-gray-500">
                    Join CareerPanda to boost your career.
                </p>

                <form className="space-y-4">
                    <div>
                        <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="name">
                            Full Name
                        </label>
                        <input
                            type="text"
                            id="name"
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                            placeholder="John Doe"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="email">
                            Email
                        </label>
                        <input
                            type="email"
                            id="email"
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                            placeholder="you@example.com"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="password">
                            Password
                        </label>
                        <input
                            type="password"
                            id="password"
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                            placeholder="••••••••"
                        />
                    </div>

                    <button
                        type="submit"
                        className="w-full rounded-lg bg-[#0F1729] py-2.5 text-sm font-bold text-white transition-all hover:bg-gray-800 hover:shadow-lg"
                    >
                        Create Account
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-gray-500">
                    Already have an account?{' '}
                    <Link to="/login" className="font-semibold text-black hover:underline">
                        Log in
                    </Link>
                </p>
            </div>
        </div>
    );
}
