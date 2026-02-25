import { useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch } from '../../../../store';
import {
    updateJobStatus,
    updateJobStatusOptimistic,
    updateJobStatusRollback,
    fetchSummary,
    selectMyJobs,
} from '../../../../store/slices/myJobsSlice';

export function useJobStatusUpdate() {
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const jobs = useSelector(selectMyJobs);
    const [isUpdating, setIsUpdating] = useState(false);

    const updateStatus = useCallback(
        async (jobId: number, newStatus: string, showToast: (message: string, type?: string) => void) => {
            setIsUpdating(true);

            // Get auth token
            const token = await getToken({ template: 'careerpanda' });
            if (!token) {
                showToast('Authentication required', 'error');
                setIsUpdating(false);
                return;
            }

            // Get current job for rollback
            const job = jobs.find((j) => j.id === jobId);
            if (!job) {
                showToast('Job not found', 'error');
                setIsUpdating(false);
                return;
            }

            const previousStatus = {
                saved: job.saved,
                savedDate: job.savedDate,
                applied: job.applied,
                appliedDate: job.appliedDate,
                interviewed: job.interviewed,
                offered: job.offered,
                rejected: job.rejected,
                updatedOn: job.updatedOn,
            };

            // Optimistic update
            dispatch(
                updateJobStatusOptimistic({
                    jobId,
                    status: newStatus,
                    previousStatus,
                })
            );

            try {
                // API call
                await dispatch(updateJobStatus({ jobId, status: newStatus, token })).unwrap();

                // Refresh summary
                dispatch(fetchSummary(token));

                // Show success toast
                showToast('Job status updated successfully', 'success');
            } catch (error: any) {
                // Rollback on error
                dispatch(updateJobStatusRollback({ jobId }));

                // Show error toast
                showToast(error.message || 'Failed to update job status', 'error');
            } finally {
                setIsUpdating(false);
            }
        },
        [dispatch, jobs, getToken]
    );

    return { updateStatus, isUpdating };
}
