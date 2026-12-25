import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ensureSchema, getSql, NotConfiguredError, queryRows } from './_lib/db.js';
import { destroyOtherSessions, getUserFromRequest } from './_lib/session.js';
import { hashPassword, verifyPassword } from './_lib/auth.js';
import { needsCurrentPassword, parseProfilePatch } from './_lib/profile.js';
import { clientIp, isRateLimited, readJsonBody, sendError, sendJson } from './_lib/http.js';
import type { UserPublic } from './_lib/types.js';

const MAX_BODY_BYTES = 8 * 1024;

/**
 * GET   → restore the session on app boot: 200 {user} or 401.
 * PATCH → edit the signed-in account: displayName, username, newPassword.
 *         Changing the username or password needs `currentPassword`; a
 *         password change also signs out every OTHER device.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'PATCH') {
    sendError(res, 405, 'method_not_allowed');
    return;
  }
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      sendError(res, 401, 'unauthorized');
      return;
    }
    if (req.method === 'GET') {
      sendJson(res, 200, { user });
      return;
    }
    await updateProfile(req, res, user);
  } catch (error) {
    if (error instanceof NotConfiguredError) {
      sendError(res, 503, 'not_configured');
      return;
    }
    console.error('me failed:', error);
    sendError(res, 500, 'server_error');
  }
}

async function updateProfile(req: VercelRequest, res: VercelResponse, user: UserPublic): Promise<void> {
  // Guards password guessing through the "current password" check.
  if (isRateLimited(`profile:${user.id}`, 10, 15 * 60_000) || isRateLimited(`profile-ip:${clientIp(req)}`, 30, 15 * 60_000)) {
    sendError(res, 429, 'rate_limited');
    return;
  }

  const parsed = parseProfilePatch(await readJsonBody(req, MAX_BODY_BYTES));
  if (!parsed.ok) {
    sendError(res, 400, parsed.code);
    return;
  }
  const { patch } = parsed;

  await ensureSchema();
  const sql = getSql();
  const rows = await queryRows<{ username: string; display_name: string | null; password_hash: string }>(sql`
    SELECT username, display_name, password_hash FROM users WHERE id = ${user.id} LIMIT 1`);
  const current = rows[0];
  if (!current) {
    sendError(res, 401, 'unauthorized');
    return;
  }

  if (needsCurrentPassword(patch, current.username)) {
    if (typeof patch.currentPassword !== 'string' || !(await verifyPassword(patch.currentPassword, current.password_hash))) {
      sendError(res, 403, 'invalid_current_password');
      return;
    }
  }

  const username = patch.username ?? current.username;
  const displayName = patch.displayName !== undefined ? patch.displayName : current.display_name;
  const passwordHash = patch.newPassword !== undefined ? await hashPassword(patch.newPassword) : current.password_hash;

  try {
    await sql`
      UPDATE users
      SET username = ${username}, display_name = ${displayName}, password_hash = ${passwordHash}, updated_at = now()
      WHERE id = ${user.id}`;
  } catch (error) {
    // Unique violation → someone else owns that username.
    if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23505') {
      sendError(res, 409, 'username_taken');
      return;
    }
    throw error;
  }

  if (patch.newPassword !== undefined) await destroyOtherSessions(req, user.id);

  sendJson(res, 200, { user: { id: user.id, username, displayName } satisfies UserPublic });
}
