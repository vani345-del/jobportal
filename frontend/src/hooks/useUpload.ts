/**
 * useUpload Hook
 * 
 * React Query hook for managing the 3-step bulk upload wizard.
 * Handles file parsing, client validation, server validation, and batch insert.
 * 
 * Task 13.3: Create useUpload hook
 * Requirements: 8.1-8.8, 9.1-9.14, 10.1-10.15, 11.1-11.13
 */

import { useState, useCallback, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import {
  downloadTemplate,
  validateUpload,
  confirmInsert,
  triggerDownload,
} from '../services/masterDataUploadApi';
import { masterDataKeys } from './useMasterData';
import {
  parseFile,
  validateFileClientSide,
  type ClientValidationResult,
} from '../utils/fileParsingUtils';
import type {
  TableName,
  ParsedRow,
  RowError,
  RowWarning,
  ValidationResult,
  ValidationSummary,
  InsertResult,
  TableConfig,
} from '../types/masterData';

/**
 * Upload wizard step type
 */
export type UploadStep = 1 | 2 | 3;

/**
 * Upload wizard state
 */
interface UploadState {
  currentStep: UploadStep;
  file: File | null;
  parsedRows: ParsedRow[];
  clientValidation: ClientValidationResult | null;
  serverValidation: ValidationResult | null;
  sessionToken: string | null;
  sessionExpiresAt: Date | null;
}

/**
 * Hook return type
 */
export interface UseUploadReturn {
  // State
  state: UploadState;

  // Step navigation
  goToStep: (step: UploadStep) => void;
  nextStep: () => void;
  previousStep: () => void;
  reset: () => void;

  // Step 1: Template download
  downloadTemplateMutation: ReturnType<typeof useMutation>;

  // Step 2: File parsing and client validation
  parseAndValidateFile: (file: File) => Promise<ClientValidationResult>;

  // Step 3: Server validation
  serverValidateMutation: ReturnType<typeof useMutation>;

  // Step 3: Confirm insert
  confirmInsertMutation: ReturnType<typeof useMutation>;

  // Session expiration
  sessionTimeRemaining: number | null;
  isSessionExpiringSoon: boolean;
}

/**
 * Initial state
 */
const initialState: UploadState = {
  currentStep: 1,
  file: null,
  parsedRows: [],
  clientValidation: null,
  serverValidation: null,
  sessionToken: null,
  sessionExpiresAt: null,
};

/**
 * React Query hook for bulk upload wizard
 * 
 * Features:
 * - 3-step wizard state management
 * - File parsing (CSV and Excel)
 * - Client-side validation
 * - Server-side validation
 * - Batch insert with progress tracking
 * - Session management with expiration tracking
 * 
 * @param table - The table name
 * @param tableConfig - The table configuration
 * @returns Upload wizard state and functions
 * 
 * @example
 * ```tsx
 * const upload = useUpload('degrees', degreesConfig);
 * 
 * // Step 1: Download template
 * upload.downloadTemplateMutation.mutate();
 * 
 * // Step 2: Parse and validate file
 * const result = await upload.parseAndValidateFile(file);
 * 
 * // Step 3: Server validation
 * upload.serverValidateMutation.mutate(file);
 * 
 * // Step 3: Confirm insert
 * upload.confirmInsertMutation.mutate();
 * ```
 */
export function useUpload(
  table: TableName,
  tableConfig: TableConfig
): UseUploadReturn {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  // Wizard state
  const [state, setState] = useState<UploadState>(initialState);

  // Session expiration tracking
  const [sessionTimeRemaining, setSessionTimeRemaining] = useState<number | null>(null);

  // Track session expiration
  useEffect(() => {
    if (!state.sessionExpiresAt) {
      setSessionTimeRemaining(null);
      return;
    }

    const interval = setInterval(() => {
      const now = new Date();
      const remaining = Math.max(0, state.sessionExpiresAt.getTime() - now.getTime());
      setSessionTimeRemaining(remaining);

      if (remaining === 0) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [state.sessionExpiresAt]);

  // Check if session is expiring soon (less than 60 seconds)
  const isSessionExpiringSoon = sessionTimeRemaining !== null && sessionTimeRemaining < 60000;

  /**
   * Step navigation functions
   */
  const goToStep = useCallback((step: UploadStep) => {
    setState(prev => ({ ...prev, currentStep: step }));
  }, []);

  const nextStep = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentStep: Math.min(3, prev.currentStep + 1) as UploadStep,
    }));
  }, []);

  const previousStep = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentStep: Math.max(1, prev.currentStep - 1) as UploadStep,
    }));
  }, []);

  const reset = useCallback(() => {
    setState(initialState);
  }, []);

  /**
   * Step 1: Download template mutation
   */
  const downloadTemplateMutation = useMutation({
    mutationFn: async () => {
      const token = await getToken();
      if (!token) {
        throw new Error('Authentication token not available');
      }
      return downloadTemplate(table, token);
    },
    onSuccess: (blob) => {
      triggerDownload(blob, `${table}-template.csv`);
    },
  });

  /**
   * Step 2: Parse and validate file
   */
  const parseAndValidateFile = useCallback(
    async (file: File): Promise<ClientValidationResult> => {
      // Use the utility function for complete client-side validation
      const result = await validateFileClientSide(file, tableConfig);

      // Parse file to get rows for state
      const parsedRows = await parseFile(file);

      // Update state
      setState(prev => ({
        ...prev,
        file,
        parsedRows,
        clientValidation: result,
      }));

      return result;
    },
    [tableConfig]
  );

  /**
   * Step 3: Server validation mutation
   */
  const serverValidateMutation = useMutation({
    mutationFn: async (file: File) => {
      const token = await getToken();
      if (!token) {
        throw new Error('Authentication token not available');
      }
      return validateUpload(table, file, token);
    },
    onSuccess: (result) => {
      console.log('Server validation result:', result);

      // Validate that we have a session token
      if (!result.sessionToken) {
        console.error('Server validation succeeded but no session token received');
        throw new Error('Server validation failed: No session token received');
      }

      // Store session token and expiration time (10 minutes from now)
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      setState(prev => ({
        ...prev,
        serverValidation: result,
        sessionToken: result.sessionToken,
        sessionExpiresAt: expiresAt,
      }));

      console.log('Session token stored:', result.sessionToken);
      console.log('Validation summary:', {
        totalRows: result.totalRows,
        validRows: result.validRows,
        errorRows: result.errorRows?.length || 0,
        warningRows: result.warningRows?.length || 0,
      });
    },
    onError: (error: any) => {
      console.error('Server validation error:', error);
      console.error('Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
    },
  });

  /**
   * Step 3: Confirm insert mutation
   */
  const confirmInsertMutation = useMutation({
    mutationFn: async () => {
      const token = await getToken();
      if (!token) {
        throw new Error('Authentication token not available');
      }

      console.log('Confirming insert with session token:', state.sessionToken);

      if (!state.sessionToken) {
        console.error('No session token in state:', state);
        throw new Error('No session token available');
      }

      return confirmInsert(table, { sessionToken: state.sessionToken }, token);
    },
    onSuccess: (result: InsertResult) => {
      console.log('Insert result:', result);

      // Invalidate cache to refresh table data
      queryClient.invalidateQueries({
        queryKey: masterDataKeys.table(table),
      });

      // Reset wizard state
      reset();
    },
    onError: (error) => {
      console.error('Confirm insert error:', error);
    },
  });

  return {
    state,
    goToStep,
    nextStep,
    previousStep,
    reset,
    downloadTemplateMutation,
    parseAndValidateFile,
    serverValidateMutation,
    confirmInsertMutation,
    sessionTimeRemaining,
    isSessionExpiringSoon,
  };
}

export default useUpload;
