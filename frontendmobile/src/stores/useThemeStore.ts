import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { DARK_PALETTE, LIGHT_PALETTE, type Palette, type ThemeMode } from '../theme/tokens';

const THEME_KEY = 'awurun_theme_mode';

function paletteFor(mode: ThemeMode): Palette {
  return mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
}

// Default to sleek sporty dark mode on mobile; user can toggle light mode anytime
const initialMode: ThemeMode = 'dark';

interface ThemeState {
  mode: ThemeMode;
  colors: Palette;
  hydrate: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: initialMode,
  colors: paletteFor(initialMode),

  hydrate: async () => {
    const saved = await SecureStore.getItemAsync(THEME_KEY);
    if (saved === 'light' || saved === 'dark') {
      set({ mode: saved, colors: paletteFor(saved) });
    }
  },

  setThemeMode: (mode) => {
    set({ mode, colors: paletteFor(mode) });
    void SecureStore.setItemAsync(THEME_KEY, mode);
  },

  toggleTheme: () => {
    const next: ThemeMode = get().mode === 'light' ? 'dark' : 'light';
    get().setThemeMode(next);
  },
}));
