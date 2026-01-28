import { useEffect } from 'react';
import { useUser, useAuth } from '@clerk/clerk-react';
import axios from 'axios';

export default function UserSync() {
    const { user, isLoaded: userLoaded } = useUser();
    const { getToken, isLoaded: authLoaded } = useAuth();

    useEffect(() => {
        const syncUser = async () => {
            if (userLoaded && authLoaded && user) {
                try {
                    const token = await getToken({ template: 'careerpanda' });
                    await axios.post(
                        `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/auth/sync`,
                        {},
                        {
                            headers: {
                                Authorization: `Bearer ${token}`,
                            },
                        }
                    );
                } catch (error) {
                    console.error('Failed to sync user:', error);
                }
            }
        };

        syncUser();
    }, [user, userLoaded, authLoaded, getToken]);

    return null;
}
