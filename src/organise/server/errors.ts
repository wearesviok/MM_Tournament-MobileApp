/** Error codes returned by the Organise API as `{ error: { code, message, fields? } }` with the HTTP status below. */
export const ORGANISE_ERRORS = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  /** The organisation isn't verified (or is suspended): no creating, submitting or publishing. */
  ORG_NOT_VERIFIED: 403,
  /** The action isn't allowed in the current status (e.g. publishing a tournament that isn't approved). */
  INVALID_STATUS: 409,
  /** Removing or demoting the last owner. */
  LAST_OWNER: 409,
  DUPLICATE_MEMBER: 409,
  CONFLICT: 409,
  /** Too many new requests in a short time (Help & support: 5 an hour). */
  RATE_LIMITED: 429,
} as const;
export type OrganiseErrorCode = keyof typeof ORGANISE_ERRORS;

export class OrganiseError extends Error {
  readonly status: number;
  constructor(
    public readonly code: OrganiseErrorCode,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'OrganiseError';
    this.status = ORGANISE_ERRORS[code];
  }
}
export const isOrganiseError = (e: unknown, code?: OrganiseErrorCode): e is OrganiseError => e instanceof OrganiseError && (!code || e.code === code);
