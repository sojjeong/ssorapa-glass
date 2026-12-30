import { create } from 'zustand';

export type ThemeMode = 'system' | 'light' | 'dark';
export type FeedbackCategory = 'bug' | 'idea' | 'etc';

export interface UserProfile {
  id: string;
  login_id: string;
  nickname: string;
  current_stage: number;
  is_admin: boolean;
}

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'danger';
}

interface AppState {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  cycleThemeMode: () => void;

  profile: UserProfile | null;
  authLoading: boolean;
  setAuth: (profile: UserProfile | null, authLoading?: boolean) => void;

  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  rulesModalOpen: boolean;
  setRulesModalOpen: (open: boolean) => void;
  feedbackModalOpen: boolean;
  feedbackPresetCategory: FeedbackCategory;
  openFeedbackModal: (category?: FeedbackCategory) => void;
  setFeedbackModalOpen: (open: boolean) => void;

  toast: ToastMessage | null;
  showToast: (message: string, tone?: ToastMessage['tone']) => void;
  clearToast: () => void;
}

const THEME_STORAGE_KEY = 'ssorapa_theme_mode';

export function applyThemeDom(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', mode);
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function getSavedThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore
  }
  return 'system';
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useAppStore = create<AppState>((set, get) => ({
  themeMode: getSavedThemeMode(),
  setThemeMode: (mode) => {
    applyThemeDom(mode);
    set({ themeMode: mode });
  },
  cycleThemeMode: () => {
    const order: ThemeMode[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(get().themeMode) + 1) % order.length];
    get().setThemeMode(next);
  },

  profile: null,
  authLoading: true,
  setAuth: (profile, authLoading = false) => set({ profile, authLoading }),

  authModalOpen: false,
  setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
  rulesModalOpen: false,
  setRulesModalOpen: (rulesModalOpen) => set({ rulesModalOpen }),
  feedbackModalOpen: false,
  feedbackPresetCategory: 'bug',
  openFeedbackModal: (category = 'bug') =>
    set({ feedbackModalOpen: true, feedbackPresetCategory: category }),
  setFeedbackModalOpen: (feedbackModalOpen) => set({ feedbackModalOpen }),

  toast: null,
  showToast: (message, tone = 'info') => {
    if (toastTimer) clearTimeout(toastTimer);
    const id = Date.now();
    set({ toast: { id, message, tone } });
    toastTimer = setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3400);
  },
  clearToast: () => set({ toast: null }),
}));
