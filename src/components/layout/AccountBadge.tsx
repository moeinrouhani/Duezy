import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Loader2, LogIn } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useAuthStore } from '../../stores/authStore';
import { RailLabel } from './RailLabel';

/** First visible character of the name, for the avatar (works for Persian too). */
function initialOf(name: string): string {
  return (Array.from(name.trim())[0] ?? '?').toUpperCase();
}

function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-accent-600 text-sm font-semibold text-white dark:bg-accent-500',
        className,
      )}
    >
      {initialOf(name)}
    </span>
  );
}

interface Props {
  /** `rail`: sidebar (desktop). `compact`: page-header chip (phones). */
  variant: 'rail' | 'compact';
  collapsed?: boolean;
}

/**
 * Who is signed in — or a Sign in button.
 *
 * `checked` is false until the first /api/me answer arrives. During that
 * window the app does not yet know whether there is a session, so the Sign in
 * button is shown disabled (with a spinner) instead of being clickable — a
 * click there could send a signed-in user to the login form.
 */
export function AccountBadge({ variant, collapsed = false }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const checked = useAuthStore((s) => s.checked);
  const pending = !checked;

  if (user) {
    const name = user.displayName ?? user.username;
    const open = () => navigate('/settings');

    if (variant === 'compact') {
      return (
        <button
          type="button"
          onClick={open}
          aria-label={`${t('settings.accountTitle')}: ${name}`}
          title={name}
          className="anim-pop flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 md:hidden"
        >
          <Avatar name={name} className="h-9 w-9" />
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={open}
        aria-label={`${t('settings.accountTitle')}: ${name}`}
        title={collapsed ? name : undefined}
        className="mb-2 flex shrink-0 items-center gap-2.5 overflow-hidden rounded-xl px-2 py-2 text-start transition-colors duration-200 hover:bg-surface-2"
      >
        {/* 8px item padding + 12px aside padding → avatar centre sits 36px from the edge, like every rail icon. */}
        <Avatar name={name} className="h-8 w-8" />
        <span className="min-w-0 flex-1" aria-hidden={collapsed}>
          <RailLabel collapsed={collapsed} className="block truncate text-sm leading-tight font-medium">
            {name}
          </RailLabel>
          <RailLabel collapsed={collapsed} className="block truncate text-[0.7rem] leading-tight text-fg-2">
            <bdi dir="ltr">@{user.username}</bdi>
          </RailLabel>
        </span>
      </button>
    );
  }

  const label = t(pending ? 'auth.checking' : 'auth.loginTab');
  const icon = pending ? (
    <Loader2 size={16} aria-hidden className="shrink-0 animate-spin" />
  ) : (
    <LogIn size={16} aria-hidden className="shrink-0 rtl:-scale-x-100" />
  );

  if (variant === 'compact') {
    return (
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        onClick={() => navigate('/auth')}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium shadow-card transition-[transform,background-color,opacity] enabled:hover:bg-surface-2 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 md:hidden"
      >
        {icon}
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      aria-label={label}
      title={collapsed ? label : undefined}
      onClick={() => navigate('/auth')}
      className="mb-2 flex h-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface text-sm font-medium shadow-card transition-[background-color,opacity,transform] duration-150 enabled:hover:bg-surface-2 enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {icon}
      {/* max-width (not display) so the label's room is released smoothly. */}
      <span
        aria-hidden={collapsed}
        className={cn(
          'overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[var(--ease-out)]',
          collapsed ? 'ms-0 max-w-0 opacity-0' : 'ms-2 max-w-40 opacity-100',
        )}
      >
        {label}
      </span>
    </button>
  );
}
