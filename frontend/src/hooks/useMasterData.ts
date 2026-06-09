/**
 * useMasterData Hook
 * 
 * React Query hook for fetching master data with caching, pagination, and filtering.
 * Implements staleTime (30s) and cacheTime (5min) for optimal performance.
 * 
 * Task 13.1: Create useMasterData hook
 * Requirements: 2.2, 2.3, 15.10
 */

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { fetchMasterData, fetchMasterDataConfig, fetchUserMasterDataConfig, fetchPendingSuggestions } from '../services/masterDataApi';
import type {
  TableName,
  MasterDataRow,
  PaginatedResponse,
  ResponseEnvelope,
  ListQueryParams,
} from '../types/masterData';

/**
 * Query key factory for master data queries
 * Ensures consistent cache keys across the application
 */
export const masterDataKeys = {
  all: ['masterData'] as const,
  table: (table: TableName) => [...masterDataKeys.all, table] as const,
  list: (table: TableName, params: ListQueryParams) =>
    [...masterDataKeys.table(table), 'list', params] as const,
  config: (table: TableName) => [...masterDataKeys.table(table), 'config'] as const,
  pending: (table: TableName) => [...masterDataKeys.table(table), 'pending'] as const,
};

/**
 * Hook options interface
 */
export interface UseMasterDataOptions extends ListQueryParams {
  enabled?: boolean;
}

/**
 * Hook return type
 */
export interface UseMasterDataReturn {
  data: PaginatedResponse<MasterDataRow> | undefined;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
  isFetching: boolean;
}

/**
 * React Query hook for fetching master data
 * 
 * Features:
 * - Automatic caching with 30s staleTime and 5min cacheTime
 * - Pagination support
 * - Search and filtering
 * - Sorting
 * - Automatic refetching on parameter changes
 * 
 * @param table - The table name to fetch data from
 * @param options - Query parameters and options
 * @returns Query result with data, loading states, and refetch function
 * 
 * @example
 * ```tsx
 * const { data, isLoading, refetch } = useMasterData('degrees', {
 *   page: 1,
 *   limit: 25,
 *   search: 'bachelor',
 *   sort: 'name',
 *   order: 'asc'
 * });
 * ```
 */
export function useMasterData(
  table: TableName,
  options: UseMasterDataOptions = {}
): UseMasterDataReturn {
  const { getToken } = useAuth();
  const { enabled = true, ...queryParams } = options;

  // Set default query parameters
  const params: ListQueryParams = {
    page: queryParams.page || 1,
    limit: queryParams.limit || 25,
    search: queryParams.search || '',
    sort: queryParams.sort || 'created_on',
    order: queryParams.order || 'desc',
    ...(queryParams.degree_id && { degree_id: queryParams.degree_id }),
    ...(queryParams.industry_id && { industry_id: queryParams.industry_id }),
  };

  const query = useQuery<
    ResponseEnvelope<PaginatedResponse<MasterDataRow>>,
    Error
  >({
    queryKey: masterDataKeys.list(table, params),
    queryFn: async () => {
      const token = await getToken();
      if (!token) {
        throw new Error('Authentication token not available');
      }
      return fetchMasterData(table, params, token);
    },
    enabled,
    staleTime: 30000, // 30 seconds - data is considered fresh for 30s
    gcTime: 300000, // 5 minutes - cache time (formerly cacheTime in v4)
    retry: 2, // Retry failed requests twice
    refetchOnWindowFocus: false, // Don't refetch when window regains focus
  });

  return {
    data: query.data?.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    isFetching: query.isFetching,
  };
}

/**
 * Hook for fetching parent options (degrees or industries)
 * Used for dropdown selections in child tables
 * 
 * @param parentTable - The parent table name ('degrees' or 'industries')
 * @param enabled - Whether the query should run
 * @returns Query result with parent options
 * 
 * @example
 * ```tsx
 * const { data: degrees, isLoading } = useParentOptions('degrees');
 * ```
 */
export function useParentOptions(
  parentTable: 'degrees' | 'industries',
  enabled = true
) {
  const { getToken } = useAuth();

  return useQuery<ResponseEnvelope<PaginatedResponse<MasterDataRow>>, Error>({
    queryKey: masterDataKeys.list(parentTable, {
      page: 1,
      limit: 100,
      sort: 'name',
      order: 'asc',
    }),
    queryFn: async () => {
      const token = await getToken();
      if (!token) {
        throw new Error('Authentication token not available');
      }
      return fetchMasterData(
        parentTable,
        {
          page: 1,
          limit: 100,
          sort: 'name',
          order: 'asc',
        },
        token
      );
    },
    enabled,
    staleTime: 300000, // 5 minutes - parent options change infrequently
    gcTime: 600000, // 10 minutes
    retry: 2,
  });
}
export function useMasterDataConfig(table: TableName) {
  const { getToken } = useAuth();
  
  return useQuery({
    queryKey: masterDataKeys.config(table),
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error('Authentication token not available');
      return fetchMasterDataConfig(table, token);
    },
    staleTime: 60000,
  });
}

export function useUserMasterDataConfig(table: TableName) {
    const { getToken } = useAuth();
    
    return useQuery({
      queryKey: [...masterDataKeys.config(table), 'user'],
      queryFn: async () => {
        const token = await getToken();
        if (!token) throw new Error('Authentication token not available');
        return fetchUserMasterDataConfig(table, token);
      },
      staleTime: 60000,
    });
  }

export function usePendingSuggestions(table: TableName) {
  const { getToken } = useAuth();
  
  return useQuery({
    queryKey: masterDataKeys.pending(table),
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error('Authentication token not available');
      return fetchPendingSuggestions(table, token);
    },
  });
}

export default useMasterData;
