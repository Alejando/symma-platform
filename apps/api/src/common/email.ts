/** Emails are compared regardless of case, so they are stored and looked up trimmed and lowercased. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeEmailInput(value: unknown): unknown {
  return typeof value === 'string' ? normalizeEmail(value) : value;
}

/** A blank optional email means "no email". */
export function normalizeOptionalEmail(
  email: string | null | undefined,
): string | null {
  if (email === null || email === undefined) {
    return null;
  }
  return normalizeEmail(email) || null;
}

export function normalizeOptionalEmailInput(value: unknown): unknown {
  return typeof value === 'string' ? normalizeOptionalEmail(value) : value;
}
