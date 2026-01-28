import { useEffect, useState } from 'react';
import { useAuth, useUser } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

interface UserData {
    id: number;
    email: string;
    name: string;
    role: string;
    subscription: string;
    subscription_details?: {
        name: string;
        start_date: string;
        end_date: string;
        status: string;
        features: Record<string, any>;
    };
}

export default function Dashboard() {
    const { getToken, signOut } = useAuth();
    const { user } = useUser();
    const navigate = useNavigate();
    const [userData, setUserData] = useState<UserData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchUserData = async () => {
            try {
                const token = await getToken({ template: 'careerpanda' });
                const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
                const response = await axios.get(`${baseUrl}/api/users/me`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setUserData(response.data);
            } catch (error) {
                console.error('Failed to fetch user data:', error);
            } finally {
                setLoading(false);
            }
        };

        if (user) {
            fetchUserData();
        }
    }, [user, getToken]);

    const handleLogout = async () => {
        await signOut();
        navigate('/login');
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    if (loading) return <div className="flex h-screen items-center justify-center">Loading...</div>;

    return (
        <div className="min-h-screen bg-gray-50 p-8">
            <div className="max-w-7xl mx-auto">
                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
                        <p className="text-gray-600 mt-2">Welcome back, {userData?.name} ({userData?.role})</p>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                    >
                        Logout
                    </button>
                </div>

                {/* Subscription Status Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-8">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center text-blue-600">
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                </svg>
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-gray-900 uppercase tracking-wide">
                                    {userData?.subscription} Plan
                                </h2>
                                <p className="text-sm text-gray-500">
                                    {userData?.subscription_details ? (
                                        <>Expires on {formatDate(userData.subscription_details.end_date)}</>
                                    ) : (
                                        'No active subscription details'
                                    )}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-4 text-sm">
                            <div className="px-4 py-2 bg-gray-50 rounded-lg border border-gray-100">
                                <span className="text-gray-500 block text-xs">Started on</span>
                                <span className="font-semibold">{formatDate(userData?.subscription_details?.start_date)}</span>
                            </div>
                            <button
                                onClick={() => navigate('/pricing')}
                                className="px-6 py-2 bg-[#2563EB] text-white rounded-lg font-semibold hover:bg-blue-700 transition-all shadow-md shadow-blue-100"
                            >
                                Upgrade Plan
                            </button>
                        </div>
                    </div>
                </div>

                {/* Featured Sections / Activity Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                        <h3 className="font-bold text-gray-900 mb-2">Resume Score</h3>
                        <div className="text-3xl font-bold text-green-600">85%</div>
                        <p className="text-xs text-gray-500 mt-1">Better than 70% of students</p>
                    </div>
                    <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                        <h3 className="font-bold text-gray-900 mb-2">Applications</h3>
                        <div className="text-3xl font-bold text-blue-600">12</div>
                        <p className="text-xs text-gray-500 mt-1">3 active this week</p>
                    </div>
                    <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                        <h3 className="font-bold text-gray-900 mb-2">Upcoming Meets</h3>
                        <div className="text-3xl font-bold text-orange-600">2</div>
                        <p className="text-xs text-gray-500 mt-1">Next: Tomorrow at 4 PM</p>
                    </div>
                </div>

                {/* Plan Features Section */}
                <div className="mt-8">
                    <h3 className="text-xl font-bold text-gray-900 mb-4">Plan Features</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {userData?.subscription_details?.features ? (
                            Object.entries(userData.subscription_details.features).map(([key, value]) => (
                                <div key={key} className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-start gap-3">
                                    <div className="mt-1">
                                        <svg className="w-4 h-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                        </svg>
                                    </div>
                                    <div>
                                        <div className="text-sm font-semibold capitalize text-gray-800">
                                            {key.replace(/_/g, ' ')}
                                        </div>
                                        <div className="text-xs text-gray-500 mt-0.5">
                                            {typeof value === 'number' && value === -1 ? 'Unlimited' :
                                                typeof value === 'boolean' && value ? 'Available' :
                                                    String(value)}
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="col-span-full text-center py-8 text-gray-400">
                                No specific features found for this plan.
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
