import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_BASE = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

export interface StudentHubMetrics {
  activeStudents: number;
  totalApplications: number;
  totalInterviews: number;
  offersReceived: number;
  activeInterviews: number;
}

export interface StudentEntry {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  avatar: string | null;
  applications: number;
  lastSeenDate: string | null;
  toolsUsed: string[];
}

export interface ApplicationHistoryEntry {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  avatar: string | null;
  companyName: string;
  companyLogoUrl: string | null;
  jobTitle: string;
  status: 'applied' | 'interviewed' | 'offered' | 'rejected';
  appliedDate: string | null;
}

export async function fetchStudentHub(
  token: string,
  page = 1,
  limit = 10,
): Promise<{ metrics: StudentHubMetrics; data: StudentEntry[]; total: number }> {
  const { data } = await axios.get(`${API_BASE}/author/resources/student-hub`, {
    params: { page, limit },
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data as { metrics: StudentHubMetrics; data: StudentEntry[]; total: number };
}

export async function fetchApplicationHistory(
  token: string,
  page = 1,
  limit = 10,
): Promise<{ data: ApplicationHistoryEntry[]; total: number }> {
  const { data } = await axios.get(`${API_BASE}/author/resources/student-hub/applications`, {
    params: { page, limit },
    headers: { Authorization: `Bearer ${token}` },
  });
  return { data: data.data, total: data.total };
}
