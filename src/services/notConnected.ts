/**
 * An action whose page isn't connected to the backend yet. Thrown instead of pretending to
 * succeed, so a player never believes a challenge, team or payment went through.
 */
export class NotConnectedError extends Error {
  constructor() {
    super("This isn't available yet. It's coming soon.");
    this.name = 'NotConnectedError';
    Object.setPrototypeOf(this, NotConnectedError.prototype);
  }
}

/** Toast text for a failed action: says "coming soon" when that is the reason. */
export const actionErrorMessage = (e: unknown, fallback = 'Something went wrong. Please try again.') => (e instanceof NotConnectedError ? e.message : fallback);
