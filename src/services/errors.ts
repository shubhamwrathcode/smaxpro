export class ApiError extends Error {
  code: string;
  status: number;
  fields?: Record<string, string>;
  pending?: string[];

  constructor(
    code: string,
    message: string,
    status = 400,
    fields?: Record<string, string>,
    pending?: string[],
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.fields = fields;
    this.pending = pending;
  }
}

export const ERROR_MESSAGES: Record<string, string> = {
  NETWORK_ERROR: 'Could not reach the server. Check your connection and try again.',
  UNAUTHORIZED: 'Your session has expired. Please sign in again.',
};

export function errorMessage(err: unknown) {
  if (!err) return '';
  const error = err as { message?: string; code?: string; pending?: string[] };
  const base = error.message || (error.code && ERROR_MESSAGES[error.code]) || 'Something went wrong.';
  if (Array.isArray(error.pending) && error.pending.length) {
    return `${base} Pending: ${error.pending.join(', ')}.`;
  }
  return base;
}
