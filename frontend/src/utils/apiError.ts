import { isAxiosError } from 'axios';

type ErrorPayload = {
  code?: string;
  message?: string;
  field?: string;
};

type ErrorEnvelope = {
  error?: ErrorPayload;
  message?: string | string[] | ErrorPayload;
  code?: string;
  field?: string;
};

export type ApiErrorDetails = {
  message: string;
  code?: string;
  field?: string;
};

export function getApiErrorDetails(
  error: unknown,
  fallbackMessage: string = 'Request failed'
): ApiErrorDetails {
  if (isAxiosError(error)) {
    const data = error.response?.data as ErrorEnvelope | string | undefined;

    if (typeof data === 'string') {
      return { message: data };
    }

    if (data?.error?.message) {
      return {
        message: data.error.message,
        code: data.error.code,
        field: data.error.field,
      };
    }

    if (typeof data?.message === 'string') {
      return {
        message: data.message,
        code: data.code,
        field: data.field,
      };
    }

    if (Array.isArray(data?.message)) {
      return {
        message: data.message.join(', '),
      };
    }

    if (data?.message && typeof data.message === 'object') {
      const messageObj = data.message as ErrorPayload;
      if (messageObj.message) {
        return {
          message: messageObj.message,
          code: messageObj.code,
          field: messageObj.field,
        };
      }
    }

    return { message: error.message || fallbackMessage };
  }

  if (error instanceof Error) {
    return { message: error.message || fallbackMessage };
  }

  return { message: fallbackMessage };
}
