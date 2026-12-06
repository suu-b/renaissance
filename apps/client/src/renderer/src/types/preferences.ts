export type ContentAlignment = 'left' | 'center' | 'right';
export type ThemeMode = 'light' | 'dark';

export interface PreferencesContextType {
  contentAlignment: ContentAlignment;
  setContentAlignment: (alignment: ContentAlignment) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  focusMode: boolean;
  setFocusMode: (enabled: boolean) => void;
  hideNotes: boolean;
  setHideNotes: (hidden: boolean) => void;
}

export interface PreferencesProviderProps {
  children: React.ReactNode;
}
