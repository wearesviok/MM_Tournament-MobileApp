/** Error codes returned by the Squad API as `{ error: { code, message, fields? } }` with the HTTP status below. */
export const SQUAD_ERRORS = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  /** 5 accepted squad memberships already. */
  SQUAD_LIMIT: 409,
  /** 3 sports already. */
  SPORT_LIMIT: 409,
  /** No free slot (accepted members = max). */
  SQUAD_FULL: 409,
  DUPLICATE_MEMBER: 409,
  ALREADY_INVITED: 409,
  INVITE_EXPIRED: 410,
  INVITE_NOT_PENDING: 409,
  LINK_INVALID: 410,
  /** Private squads take members by invitation only. */
  PRIVATE_SQUAD: 403,
  RECRUITMENT_CLOSED: 409,
  ADMIN_MUST_TRANSFER: 409,
  PLAYER_UNAVAILABLE: 409,
  MESSAGING_FORBIDDEN: 403,
  NAME_TAKEN: 409,
  SQUAD_ARCHIVED: 410,
  CONFLICT: 409,
  RATE_LIMITED: 429,
} as const;

export type SquadErrorCode = keyof typeof SQUAD_ERRORS;

export class SquadError extends Error {
  readonly status: number;
  constructor(
    public readonly code: SquadErrorCode,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'SquadError';
    this.status = SQUAD_ERRORS[code];
  }
}

export const isSquadError = (e: unknown, code?: SquadErrorCode): e is SquadError =>
  e instanceof SquadError && (code === undefined || e.code === code);
