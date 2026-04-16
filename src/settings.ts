export interface Settings {
  jumpSmall: number;   // percentage of viewport
  jumpMedium: number;
  jumpLarge: number;
  overlapLines: number;
  theme: 'light' | 'dark' | 'sepia';
  mode: 'jump' | 'page';
}

const STORAGE_KEY = 'noscroll-settings';

const DEFAULTS: Settings = {
  jumpSmall: 25,
  jumpMedium: 50,
  jumpLarge: 100,
  overlapLines: 3,
  theme: 'light',
  mode: 'jump',
};

function detectSystemTheme(): 'light' | 'dark' {
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...DEFAULTS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore corrupt storage
  }
  return { ...DEFAULTS, theme: detectSystemTheme() };
}

export function saveSettings(settings: Settings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}
