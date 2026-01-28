import { useEffect, useState } from 'react';
import { useAuth, useUser } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

interface UserData {
    id: number;
    email: string;
    name: string;
    role: string;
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

    const getBoxCount = (role: string) => {
        switch (role?.toLowerCase()) {
            case 'super admin': return 1;
            case 'admin': return 2;
            case 'student': return 3;
            case 'recruiter': return 4;
            case 'consultant': return 5;
            case 'author': return 6;
            default: return 0;
        }
    };

    if (loading) return <div className="flex h-screen items-center justify-center">Loading...</div>;

    const boxCount = userData ? getBoxCount(userData.role) : 0;
    const colors = ['bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500', 'bg-pink-500'];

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

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {Array.from({ length: boxCount }).map((_, index) => (
                        <div
                            key={index}
                            className={`${colors[index % colors.length]} h-48 rounded-2xl shadow-lg flex items-center justify-center text-white text-2xl font-bold transition-transform hover:scale-105`}
                        >
                            Box {index + 1}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
