export type ContentSize = 'compact' | 'wide';

export interface PreferencesContextType {
  contentSize: ContentSize;
  setContentSize: (size: ContentSize) => void;
}

export interface PreferencesProviderProps {
  children: React.ReactNode;
}
