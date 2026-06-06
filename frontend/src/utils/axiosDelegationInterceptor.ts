/**
 * Axios request interceptor that injects the X-Acting-As-User-Id header
 * when an agent has an active delegation session.
 *
 * Call setupDelegationInterceptor(store) once in main.tsx BEFORE the app renders.
 */
import axios from 'axios';
import api from '../config/axios';
import type { Store } from '@reduxjs/toolkit';
import type { RootState } from '../store';
import { resumeApi } from '../pages/job-seeker/resume-builder/api/resumeBuilderApi';

let interceptorId: number | null = null;
let apiInterceptorId: number | null = null;
let resumeApiInterceptorId: number | null = null;

export function setupDelegationInterceptor(store: Store<RootState>) {
  if (interceptorId !== null) return; // idempotent

  const applyHeader = (config: any) => {
    const state = store.getState();
    const userId = state.delegation?.userId;
    if (userId) {
      config.headers = config.headers ?? {};
      config.headers['X-Acting-As-User-Id'] = String(userId);
    }
    return config;
  };

  interceptorId = axios.interceptors.request.use(applyHeader);
  apiInterceptorId = api.interceptors.request.use(applyHeader);
  resumeApiInterceptorId = resumeApi.interceptors.request.use(applyHeader);
}
