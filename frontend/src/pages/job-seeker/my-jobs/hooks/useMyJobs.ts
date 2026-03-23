import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch } from '../../../../store';
import {
    fetchMyJobs,
    fetchSummary,
    selectMyJobs,
    selectSummary,
    selectMyJobsStatus,
    type TabType,
    type JobWithDetails,
} from '../../../../store/slices/myJobsSlice';

export function useMyJobs(tab: TabType) {
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const jobs = useSelector(selectMyJobs);
    const summary = useSelector(selectSummary);
    const status = useSelector(selectMyJobsStatus);

    useEffect(() => {
        const loadData = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchMyJobs({ tab, token }));
                dispatch(fetchSummary(token));
            }
        };
        loadData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab, dispatch]);

    const filteredJobs = useMemo(() => {
        return filterJobsByTab(jobs, tab);
    }, [jobs, tab]);

    return { jobs: filteredJobs, summary, status };
}

function filterJobsByTab(jobs: JobWithDetails[], tab: TabType): JobWithDetails[] {
    switch (tab) {
        case 'all':
            return jobs;
        case 'saved':
            return jobs.filter((j) => j.saved && !j.applied && !j.interviewed && !j.offered && !j.rejected);
        case 'applied':
            return jobs.filter((j) => j.applied && !j.interviewed && !j.offered && !j.rejected);
        case 'interviewed':
            return jobs.filter((j) => j.interviewed && !j.offered && !j.rejected);
        case 'offered':
            return jobs.filter((j) => j.offered);
        case 'rejected':
            return jobs.filter((j) => j.rejected);
        default:
            return jobs;
    }
}

