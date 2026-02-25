import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

export const myJobsApi = {
    getJobs: async (tab?: string) => {
        const params = tab && tab !== 'all' ? { tab } : {};
        return await axios.get(`${API_URL}/my-jobs`, { params });
    },

    getSummary: async () => {
        return await axios.get(`${API_URL}/my-jobs/summary`);
    },

    updateStatus: async (jobId: number, status: string) => {
        return await axios.patch(`${API_URL}/my-jobs/${jobId}/status`, { status });
    },

    createTracking: async (jobId: number) => {
        return await axios.post(`${API_URL}/my-jobs`, { jobId });
    },

    deleteTracking: async (jobId: number) => {
        return await axios.delete(`${API_URL}/my-jobs/${jobId}`);
    },
};
