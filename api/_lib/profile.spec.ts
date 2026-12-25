import { describe, expect, it } from 'vitest';
import { needsCurrentPassword, parseProfilePatch } from './profile';

describe('parseProfilePatch', () => {
  it('only keeps the fields that were sent', () => {
    expect(parseProfilePatch({ displayName: '  Sara  Z ' })).toEqual({ ok: true, patch: { displayName: 'Sara Z' } });
  });

  it('lets an empty display name clear it', () => {
    expect(parseProfilePatch({ displayName: '   ' })).toEqual({ ok: true, patch: { displayName: null } });
    expect(parseProfilePatch({ displayName: null })).toEqual({ ok: true, patch: { displayName: null } });
  });

  it('normalises the username and rejects invalid ones', () => {
    expect(parseProfilePatch({ username: ' Sara.Z ' })).toEqual({ ok: true, patch: { username: 'sara.z' } });
    expect(parseProfilePatch({ username: 'a b' })).toEqual({ ok: false, code: 'invalid_username' });
    expect(parseProfilePatch({ username: 'ab' })).toEqual({ ok: false, code: 'invalid_username' });
  });

  it('rejects weak new passwords and wrong types', () => {
    expect(parseProfilePatch({ newPassword: 'short' })).toEqual({ ok: false, code: 'weak_password' });
    expect(parseProfilePatch({ displayName: 5 })).toEqual({ ok: false, code: 'bad_request' });
    expect(parseProfilePatch([])).toEqual({ ok: false, code: 'bad_request' });
  });
});

describe('needsCurrentPassword', () => {
  it('is not required for a display-name change or an unchanged username', () => {
    expect(needsCurrentPassword({ displayName: 'x' }, 'sara')).toBe(false);
    expect(needsCurrentPassword({ username: 'sara' }, 'sara')).toBe(false);
  });
  it('is required for a new username or a new password', () => {
    expect(needsCurrentPassword({ username: 'sara2' }, 'sara')).toBe(true);
    expect(needsCurrentPassword({ newPassword: 'long-enough-1' }, 'sara')).toBe(true);
  });
});
