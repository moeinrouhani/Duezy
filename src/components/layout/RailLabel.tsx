import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

/**
 * Sidebar text that fades and slides away when the rail is collapsed. It never
 * wraps and stays in the DOM, so nothing reflows mid-animation — the
 * sidebar's own `overflow-hidden` simply clips it as the width shrinks.
 */
export function RailLabel({
  collapsed,
  children,
  className,
}: {
  collapsed: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden={collapsed}
      className={cn(
        'whitespace-nowrap transition-[opacity,transform] duration-200 ease-[var(--ease-out)]',
        collapsed ? 'pointer-events-none -translate-x-1 opacity-0 rtl:translate-x-1' : 'opacity-100 delay-100',
        className,
      )}
    >
      {children}
    </span>
  );
}
