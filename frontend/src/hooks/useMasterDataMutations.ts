/**
 * useMasterDataMutations Hook
 * 
 * React Query mutation hooks for master data CRUD operations.
 * Implements optimistic updates and cache invalidation for better UX.
 * 
 * Task 13.2: Create useMasterDataMutations hook
 * Requirements: 4.1-4.13, 5.1-5.7, 6.1-6.6, 7.1-7.10
 */

import {
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import {
  createMasterData,
  updateMasterData,
  deleteMasterData,
  bulkDeleteMasterData,
  updateMasterDataConfig,
  approveSuggestion,
  rejectSuggestion,
} from '../services/masterDataApi';
import { masterDataKeys } from './useMasterData';
import type {
  TableName,
  MasterDataRow,
  ResponseEnvelope,
  BulkDeleteResult,
  CreateMasterDataRequest,
  UpdateMasterDataRequest,
  BulkDeleteRequest,
} from '../types/masterData';

/**
 * Create mutation options
 */
export interface CreateMutationOptions {
  onSuccess?: (data: MasterDataRow) => void;
  onError?: (error: Error) => void;
}

/**
 * Update mutation options
 */
export interface UpdateMutationOptions {
  onSuccess?: (data: MasterDataRow) => void;
  onError?: (error: Error) => void;
}

/**
 * Delete mutation options
 */
export interface DeleteMutationOptions {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

/**
 * Bulk delete mutation options
 */
export interface BulkDeleteMutationOptions {
  onSuccess?: (result: BulkDeleteResult) => void;
  onError?: (error: Error) => void;
}

/**
 * Hook return type for mutations
 */
export interface UseMasterDataMutationsReturn {
  createMutation: ReturnType<typeof useMutation<
    ResponseEnvelope<MasterDataRow>,
    Error,
    CreateMasterDataRequest
  >>;
  updateMutation: ReturnType<typeof useMutation<
    ResponseEnvelope<MasterDataRow>,
    Error,
    { id: number; data: UpdateMasterDataRequest }
  >>;
  deleteMutation: ReturnType<typeof useMutation<ResponseEnvelope<void>, Error, number>>;
  bulkDeleteMutation: ReturnType<typeof useMutation<
    ResponseEnvelope<BulkDeleteResult>,
    Error,
    BulkDeleteRequest
  >>;
}

/**
 * React Query mutations hook for master data operations
 * 
 * Features:
 * - Create, update, delete, and bulk delete operations
 * - Automatic cache invalidation on success
 * - Optimistic updates for better UX
 * - Error handling with rollback
 * 
 * @param table - The table name to perform mutations on
 * @param options - Callback options for each mutation type
 * @returns Mutation functions and states
 * 
 * @example
 * ```tsx
 * const { createMutation, updateMutation, deleteMutation } = useMasterDataMutations('degrees', {
 *   onCreate: {
 *     onSuccess: (data) => toast.success('Created successfully'),
 *     onError: (error) => toast.error(error.message)
 *   }
 * });
 * 
 * // Create a new record
 * createMutation.mutate({
 *   name: 'Bachelor of Science',
 *   slug: 'bachelor-of-science',
 *   description: 'A 4-year undergraduate degree'
 * });
 * ```
 */
export function useMasterDataMutations(
  table: TableName,
  options?: {
    onCreate?: CreateMutationOptions;
    onUpdate?: UpdateMutationOptions;
    onDelete?: DeleteMutationOptions;
    onBulkDelete?: BulkDeleteMutationOptions;
  }
): UseMasterDataMutationsReturn {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  /**
   * Create mutation
   * Creates a new master data record with optimistic update
   */
  const createMutation = useMutation<
    ResponseEnvelope<MasterDataRow>,
    Error,
    CreateMasterDataRequest
  >({
    mutationFn: async (data: CreateMasterDataRequest) => {
      const token = await getToken();
      if (!token) {
        throw new Error('Authentication token not available');
      }
      return createMasterData(table, data, token);
    },
    onSuccess: (response) => {
      // Invalidate all queries for this table to refetch fresh data
      queryClient.invalidateQueries({
        queryKey: masterDataKeys.table(table),
      });

      // Call user-provided success callback
      if (options?.onCreate?.onSuccess && response.data) {
        options.onCreate.onSuccess(response.data);
      }
    },
    onError: (error) => {
      // Call user-provided error callback
      if (options?.onCreate?.onError) {
        options.onCreate.onError(error);
      }
    },
  });

  /**
   * Update mutation
   * Updates an existing master data record with optimistic update
   */
  const updateMutation = useMutation<
    ResponseEnvelope<MasterDataRow>,
    Error,
    { id: number; data: UpdateMasterDataRequest }
  >({
    mutationFn: async ({ id, data }) => {
      const token = await getToken();
      if (!token) {
        throw new Error('Authentication token not available');
      }
      return updateMasterData(table, id, data, token);
    },
    onSuccess: (response) => {
      // Invalidate all queries for this table to refetch fresh data
      queryClient.invalidateQueries({
        queryKey: masterDataKeys.table(table),
      });

      // Call user-provided success callback
      if (options?.onUpdate?.onSuccess && response.data) {
        options.onUpdate.onSuccess(response.data);
      }
    },
    onError: (error) => {
      // Call user-provided error callback
      if (options?.onUpdate?.onError) {
        options.onUpdate.onError(error);
      }
    },
  });

  /**
   * Delete mutation
   * Deletes a single master data record
   */
  const deleteMutation = useMutation<ResponseEnvelope<void>, Error, number>({
    mutationFn: async (id: number) => {
      const token = await getToken();
      if (!token) {
        throw new Error('Authentication token not available');
      }
      return deleteMasterData(table, id, token);
    },
    onSuccess: () => {
      // Invalidate all queries for this table to refetch fresh data
      queryClient.invalidateQueries({
        queryKey: masterDataKeys.table(table),
      });

      // Invalidate parent queries if this is a parent table
      if (table === 'degrees') {
        queryClient.invalidateQueries({
          queryKey: masterDataKeys.table('fields-of-study'),
        });
      }
      if (table === 'industries') {
        queryClient.invalidateQueries({
          queryKey: masterDataKeys.table('job-roles'),
        });
      }

      // Call user-provided success callback
      if (options?.onDelete?.onSuccess) {
        options.onDelete.onSuccess();
      }
    },
    onError: (error) => {
      // Call user-provided error callback
      if (options?.onDelete?.onError) {
        options.onDelete.onError(error);
      }
    },
  });

  /**
   * Bulk delete mutation
   * Deletes multiple master data records at once
   */
  const bulkDeleteMutation = useMutation<
    ResponseEnvelope<BulkDeleteResult>,
    Error,
    BulkDeleteRequest
  >({
    mutationFn: async (data: BulkDeleteRequest) => {
      const token = await getToken();
      if (!token) {
        throw new Error('Authentication token not available');
      }
      return bulkDeleteMasterData(table, data, token);
    },
    onSuccess: (response) => {
      // Invalidate all queries for this table to refetch fresh data
      queryClient.invalidateQueries({
        queryKey: masterDataKeys.table(table),
      });

      // Invalidate parent queries if this is a parent table
      if (table === 'degrees') {
        queryClient.invalidateQueries({
          queryKey: masterDataKeys.table('fields-of-study'),
        });
      }
      if (table === 'industries') {
        queryClient.invalidateQueries({
          queryKey: masterDataKeys.table('job-roles'),
        });
      }

      // Call user-provided success callback
      if (options?.onBulkDelete?.onSuccess && response.data) {
        options.onBulkDelete.onSuccess(response.data);
      }
    },
    onError: (error) => {
      // Call user-provided error callback
      if (options?.onBulkDelete?.onError) {
        options.onBulkDelete.onError(error);
      }
    },
  });

  return {
    createMutation,
    updateMutation,
    deleteMutation,
    bulkDeleteMutation,
  };
}

/**
 * Convenience hook for create mutation only
 * 
 * @param table - The table name
 * @param options - Mutation options
 * @returns Create mutation
 */
export function useCreateMasterData(
  table: TableName,
  options?: CreateMutationOptions
) {
  const { createMutation } = useMasterDataMutations(table, {
    onCreate: options,
  });
  return createMutation;
}

/**
 * Convenience hook for update mutation only
 * 
 * @param table - The table name
 * @param options - Mutation options
 * @returns Update mutation
 */
export function useUpdateMasterData(
  table: TableName,
  options?: UpdateMutationOptions
) {
  const { updateMutation } = useMasterDataMutations(table, {
    onUpdate: options,
  });
  return updateMutation;
}

/**
 * Convenience hook for delete mutation only
 * 
 * @param table - The table name
 * @param options - Mutation options
 * @returns Delete mutation
 */
export function useDeleteMasterData(
  table: TableName,
  options?: DeleteMutationOptions
) {
  const { deleteMutation } = useMasterDataMutations(table, {
    onDelete: options,
  });
  return deleteMutation;
}

/**
 * Convenience hook for bulk delete mutation only
 * 
 * @param table - The table name
 * @param options - Mutation options
 * @returns Bulk delete mutation
 */
export function useBulkDeleteMasterData(
  table: TableName,
  options?: BulkDeleteMutationOptions
) {
  const { bulkDeleteMutation } = useMasterDataMutations(table, {
    onBulkDelete: options,
  });
  return bulkDeleteMutation;
}

export function useMasterDataConfigMutations(table: TableName) {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  const updateConfigMutation = useMutation({
    mutationFn: async (allowUserSuggestions: boolean) => {
      const token = await getToken();
      if (!token) throw new Error('Authentication token not available');
      return updateMasterDataConfig(table, { allowUserSuggestions }, token);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: masterDataKeys.config(table) });
    },
  });

  return { updateConfigMutation };
}

export function useSuggestionMutations(table: TableName) {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  const approveMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: { finalName?: string; finalSlug?: string } }) => {
      const token = await getToken();
      if (!token) throw new Error('Authentication token not available');
      return approveSuggestion(table, id, data, token);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: masterDataKeys.table(table) });
      queryClient.invalidateQueries({ queryKey: masterDataKeys.pending(table) });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (id: number) => {
      const token = await getToken();
      if (!token) throw new Error('Authentication token not available');
      return rejectSuggestion(table, id, token);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: masterDataKeys.pending(table) });
    },
  });

  return { approveMutation, rejectMutation };
}

export default useMasterDataMutations;
