
import { Link } from 'react-router-dom';

export default function Login() {
    return (
        <div className="flex min-h-[calc(100vh-85px)] items-center justify-center bg-[#f8f9fa] px-4 py-8">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-gray-100/50">
                <h2 className="mb-2 text-center text-2xl font-bold text-[#0F1729]">Welcome Back</h2>
                <p className="mb-6 text-center text-sm text-gray-500">
                    Enter your credentials to access your account.
                </p>

                <form className="space-y-4">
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

                    <div className="flex items-center justify-between text-xs">
                        <label className="flex items-center gap-2 text-gray-600">
                            <input type="checkbox" className="rounded border-gray-300 text-black focus:ring-black" />
                            Remember me
                        </label>
                        <a href="#" className="font-medium text-black hover:underline">Forgot password?</a>
                    </div>

                    <button
                        type="submit"
                        className="w-full rounded-lg bg-[#0F1729] py-2.5 text-sm font-bold text-white transition-all hover:bg-gray-800 hover:shadow-lg"
                    >
                        Sign In
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-gray-500">
                    Don't have an account?{' '}
                    <Link to="/register" className="font-semibold text-black hover:underline">
                        Sign up
                    </Link>
                </p>
            </div>
        </div>
    );
}
