import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

export const reportJobApi = {
    reportJob: async (jobId: number, reportReason: string | undefined, token: string) => {
        return axios.post(
            `${API_URL}/report-job`,
            { jobId, reportReason },
            { headers: { Authorization: `Bearer ${token}` } },
        );
    },
};
