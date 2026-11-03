'use client';

import { useSyncExternalStore } from 'react';
import styles from './Common.module.css';

type Theme = 'light' | 'dark';
const THEME_EVENT = 'temachange';

function currentTheme(): Theme {
  const attr = document.documentElement.dataset.theme;
  if (attr === 'light' || attr === 'dark') return attr;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', onChange);
  window.addEventListener(THEME_EVENT, onChange);
  return () => {
    media.removeEventListener('change', onChange);
    window.removeEventListener(THEME_EVENT, onChange);
  };
}

export function ThemeToggle() {
  const theme = useSyncExternalStore<Theme | null>(subscribe, currentTheme, () => null);

  const toggle = () => {
    const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('tema', next);
    } catch {
      // Sem armazenamento (modo privado): o tema vale só nesta visita.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return (
    <button type="button" className={styles.textButton} onClick={toggle}>
      {theme === 'dark' ? 'Tema claro' : theme === 'light' ? 'Tema escuro' : 'Tema'}
    </button>
  );
}
