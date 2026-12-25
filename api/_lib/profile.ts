import { isValidPassword, normalizeDisplayName, normalizeUsername } from './auth.js';
import type { ApiErrorCode } from './types.js';

/**
 * Validation for PATCH /api/me, kept free of I/O so it is unit-testable.
 * Only the fields present in the body are touched.
 */
export interface ProfilePatch {
  /** `null` clears the display name. */
  displayName?: string | null;
  username?: string;
  newPassword?: string;
  currentPassword?: string;
}

export type ParsedProfilePatch = { ok: true; patch: ProfilePatch } | { ok: false; code: ApiErrorCode };

export function parseProfilePatch(body: unknown): ParsedProfilePatch {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return { ok: false, code: 'bad_request' };
  const raw = body as Record<string, unknown>;
  const patch: ProfilePatch = {};

  if (raw.displayName !== undefined) {
    if (raw.displayName !== null && typeof raw.displayName !== 'string') return { ok: false, code: 'bad_request' };
    patch.displayName = normalizeDisplayName(raw.displayName); // '' / whitespace → null (cleared)
  }
  if (raw.username !== undefined) {
    const username = normalizeUsername(raw.username);
    if (!username) return { ok: false, code: 'invalid_username' };
    patch.username = username;
  }
  if (raw.newPassword !== undefined) {
    if (!isValidPassword(raw.newPassword)) return { ok: false, code: 'weak_password' };
    patch.newPassword = raw.newPassword;
  }
  if (raw.currentPassword !== undefined) {
    if (typeof raw.currentPassword !== 'string') return { ok: false, code: 'bad_request' };
    patch.currentPassword = raw.currentPassword;
  }
  return { ok: true, patch };
}

/** Changing the login identity (username / password) must be re-authorised with the current password. */
export function needsCurrentPassword(patch: ProfilePatch, currentUsername: string): boolean {
  return (patch.username !== undefined && patch.username !== currentUsername) || patch.newPassword !== undefined;
}
