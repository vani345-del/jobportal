import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { getApiUrl } from '../../../config/api';

export default function AdminConsultationRedirect() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getToken } = useAuth();

  useEffect(() => {
    const run = async () => {
      if (!id) {
        navigate('/admin/users', { replace: true });
        return;
      }

      const token = await getToken();
      if (!token) {
        navigate('/admin/users', { replace: true });
        return;
      }

      try {
        const response = await axios.get(
          getApiUrl(`/api/consultations/admin/sessions/${id}`),
          { headers: { Authorization: `Bearer ${token}` } },
        );

        const session = response.data?.data ?? response.data;
        const consultantUserId = session?.consultant?.consultant_id
          ? Number(session.consultant.consultant_id)
          : null;

        navigate(
          consultantUserId ? `/admin/users/${consultantUserId}` : '/admin/users',
          { replace: true },
        );
      } catch {
        navigate('/admin/users', { replace: true });
      }
    };

    run();
  }, [id, getToken, navigate]);

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#fcfbf7]">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#059669] border-t-transparent"></div>
    </div>
  );
}
