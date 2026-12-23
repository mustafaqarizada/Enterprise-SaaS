import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'nexus-theme';

export function readStoredTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

function systemPrefersDark(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

/** Puts the `dark` class on <html> (and the matching color-scheme) for a choice. */
export function applyTheme(choice: ThemeChoice): boolean {
  const dark = choice === 'dark' || (choice === 'system' && systemPrefersDark());
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  return dark;
}

const QUERY = '(prefers-color-scheme: dark)';

function subscribeSystem(onChange: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

/** Current theme choice, whether it is dark right now, and a toggle between light and dark. */
export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>(readStoredTheme);
  const systemDark = useSyncExternalStore(subscribeSystem, systemPrefersDark, () => false);
  const dark = choice === 'dark' || (choice === 'system' && systemDark);

  useEffect(() => {
    applyTheme(choice);
  }, [choice, systemDark]);

  const toggle = useCallback(() => {
    const next: ThemeChoice = dark ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* storage can be blocked; the choice still applies for this visit */
    }
    setChoice(next);
  }, [dark]);

  return { choice, dark, toggle };
}
