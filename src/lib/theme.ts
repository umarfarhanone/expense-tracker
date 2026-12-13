import { useEffect, useState } from 'react';
import { useStore } from './store';

const query = () => window.matchMedia('(prefers-color-scheme: dark)');

/** The theme actually shown: the saved choice, or the OS setting when set to "system". */
export function useResolvedTheme(): 'light' | 'dark' {
  const { data } = useStore();
  const pref = data.settings.theme;
  const [osDark, setOsDark] = useState(() => query().matches);

  useEffect(() => {
    const q = query();
    const on = (e: MediaQueryListEvent) => setOsDark(e.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);

  return pref === 'system' ? (osDark ? 'dark' : 'light') : pref;
}

/** Keeps <html data-theme> in sync with the resolved theme. */
export function ThemeSync() {
  const theme = useResolvedTheme();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#181715' : '#f2efe8');
  }, [theme]);
  return null;
}
