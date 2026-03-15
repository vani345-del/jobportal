import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { getApiUrl } from '../../../../config/api';

export interface UseDashboardApiOptions {
    url: string;
    params?: Record<string, string | number>;
    headers?: Record<string, string>;
    transform?: (data: any) => any;
    enabled?: boolean;
}

export interface UseDashboardApiResult<T> {
    data: T | null;
    loading: boolean;
    error: string | null;
    retry: () => void;
}

export function useDashboardApi<T>(options: UseDashboardApiOptions): UseDashboardApiResult<T> {
    const { url, params, headers, transform, enabled = true } = options;

    const [data, setData] = useState<T | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [retryCount, setRetryCount] = useState(0);

    // Keep a stable ref to transform so it doesn't trigger re-fetches
    const transformRef = useRef(transform);
    transformRef.current = transform;

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            const response = await axios.get(getApiUrl(url), {
                params,
                headers,
            });

            const body = response.data;

            if (body && body.success === false) {
                setError('Request failed. Please try again.');
                setData(null);
                return;
            }

            const result = transformRef.current ? transformRef.current(body) : body;
            setData(result as T);
        } catch (err: any) {
            const message =
                err?.response?.data?.message ||
                err?.message ||
                'Unable to load data. Please try again.';
            setError(message);
            setData(null);
        } finally {
            setLoading(false);
        }
    }, [url, JSON.stringify(params), JSON.stringify(headers)]);

    useEffect(() => {
        if (!enabled) {
            return;
        }
        fetchData();
    }, [enabled, fetchData, retryCount]);

    const retry = useCallback(() => {
        setError(null);
        setLoading(true);
        setRetryCount((c) => c + 1);
    }, []);

    return { data, loading, error, retry };
}
