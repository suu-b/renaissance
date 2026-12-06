export type ContentSize = 'compact' | 'wide';
export type ThemeMode = 'light' | 'dark';

export interface PreferencesContextType {
  contentSize: ContentSize;
  setContentSize: (size: ContentSize) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
}

export interface PreferencesProviderProps {
  children: React.ReactNode;
}
