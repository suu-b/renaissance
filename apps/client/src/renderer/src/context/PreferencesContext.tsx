import { createContext, useContext, useState } from 'react';
import {
  ContentSize,
  PreferencesContextType,
  PreferencesProviderProps
} from '../types/preferences';

const PreferencesContext = createContext<PreferencesContextType | null>(null);

export function PreferencesProvider({ children }: PreferencesProviderProps) {
  const [contentSize, setContentSizeState] = useState<ContentSize>('compact');

  const setContentSize = (size: ContentSize) => {
    console.log('[Preferences] Content size changed:', size);
    setContentSizeState(size);
  };

  return (
    <PreferencesContext.Provider value={{ contentSize, setContentSize }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }
  return context;
}
