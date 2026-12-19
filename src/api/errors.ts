export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;
  /** Seconds the server asked us to wait (`Retry-After`), when it said so. */
  retryAfterSec?: number;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

/** True when `e` is an ApiError; if `code` is given it must match, ignoring case. */
export function isApiError(e: unknown, code?: string): e is ApiError {
  if (!(e instanceof ApiError)) return false;
  return code === undefined || e.code.toLowerCase() === code.toLowerCase();
}
