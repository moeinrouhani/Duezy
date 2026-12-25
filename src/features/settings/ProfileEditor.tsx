import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { Input, PasswordInput } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';
import { ApiError } from '../../sync/api';
import type { ProfilePatch } from '../../sync/api';

// Mirrors the server's rules (api/_lib/auth.ts) so mistakes are caught before a round trip.
const USERNAME_RE = /^[a-z0-9_.-]{3,32}$/;
const MIN_PASSWORD = 8;

/** Edit the signed-in account: display name, username and (optionally) password. */
export function ProfileEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const showSnackbar = useUiStore((s) => s.showSnackbar);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Start from the stored values each time the dialog opens.
  useEffect(() => {
    if (!open || !user) return;
    setDisplayName(user.displayName ?? '');
    setUsername(user.username);
    setNewPassword('');
    setCurrentPassword('');
    setError(null);
    // Deliberately keyed on `open` only: a background refresh of `user` must not wipe what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!user) return null;

  const cleanName = displayName.trim().replace(/\s+/g, ' ');
  const cleanUsername = username.trim().toLowerCase();
  const nameChanged = cleanName !== (user.displayName ?? '');
  const usernameChanged = cleanUsername !== user.username;
  const passwordChanged = newPassword.length > 0;
  const needsCurrent = usernameChanged || passwordChanged;

  const usernameInvalid = !USERNAME_RE.test(cleanUsername);
  const passwordInvalid = passwordChanged && newPassword.length < MIN_PASSWORD;
  const canSave =
    (nameChanged || usernameChanged || passwordChanged) &&
    !usernameInvalid &&
    !passwordInvalid &&
    (!needsCurrent || currentPassword.length > 0) &&
    !saving;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    const patch: ProfilePatch = {};
    if (nameChanged) patch.displayName = cleanName === '' ? null : cleanName;
    if (usernameChanged) patch.username = cleanUsername;
    if (passwordChanged) patch.newPassword = newPassword;
    if (needsCurrent) patch.currentPassword = currentPassword;

    setSaving(true);
    setError(null);
    try {
      await updateProfile(patch);
      showSnackbar(t('profile.savedToast'));
      onClose();
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : 'server';
      setError(t(`auth.error.${code}`, { defaultValue: t('auth.error.server') }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('profile.editTitle')}>
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <Input
          label={t('profile.displayNameLabel')}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={60}
          autoComplete="name"
        />

        <Input
          label={t('auth.usernameLabel')}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          dir="ltr"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={32}
          error={usernameInvalid && username !== '' ? t('auth.error.invalid_username') : undefined}
        />

        <div className="flex flex-col gap-3 rounded-2xl border border-line p-3.5">
          <p className="text-xs font-semibold text-fg-2">{t('profile.changePasswordTitle')}</p>
          <PasswordInput
            label={t('profile.newPasswordLabel')}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            maxLength={200}
            error={passwordInvalid ? t('auth.error.weak_password') : undefined}
          />
          <p className="-mt-1.5 text-[0.7rem] leading-5 text-fg-2">
            {passwordChanged ? t('profile.otherDevicesNote') : t('profile.newPasswordHint')}
          </p>
        </div>

        {/* Only asked for when it is actually needed (new username or password). */}
        {needsCurrent && (
          <div className="anim-fade-in flex flex-col gap-1.5">
            <PasswordInput
              label={t('profile.currentPasswordLabel')}
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              maxLength={200}
            />
            <p className="text-[0.7rem] leading-5 text-fg-2">{t('profile.currentPasswordHint')}</p>
          </div>
        )}

        {error && (
          <p key={error} className="anim-shake text-xs leading-5 text-danger" role="alert">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" className="flex-1" disabled={!canSave}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
