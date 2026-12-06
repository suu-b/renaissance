import React, { createContext, useContext, useState } from 'react';
import {
  ContentSize,
  PreferencesContextType,
  PreferencesProviderProps,
  ThemeMode
} from '../types/preferences';

const PreferencesContext = createContext<PreferencesContextType | null>(null);

export function PreferencesProvider({ children }: PreferencesProviderProps): React.JSX.Element {
  const [contentSize, setContentSizeState] = useState<ContentSize>('compact');
  const [theme, setThemeState] = useState<ThemeMode>('light');

  const setContentSize = (size: ContentSize): void => {
    console.log('[Preferences] Content size changed:', size);
    setContentSizeState(size);
  };

  const setTheme = (nextTheme: ThemeMode): void => {
    console.log('[Preferences] Theme changed:', nextTheme);
    setThemeState(nextTheme);
  };

  return (
    <PreferencesContext.Provider value={{ contentSize, setContentSize, theme, setTheme }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextType {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }
  return context;
}
