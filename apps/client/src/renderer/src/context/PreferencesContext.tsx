import React, { createContext, useContext, useState } from 'react';
import {
  ContentAlignment,
  PreferencesContextType,
  PreferencesProviderProps,
  ThemeMode
} from '../types/preferences';

const PreferencesContext = createContext<PreferencesContextType | null>(null);

export function PreferencesProvider({ children }: PreferencesProviderProps): React.JSX.Element {
  const [contentAlignment, setContentAlignmentState] = useState<ContentAlignment>('center');
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [focusMode, setFocusModeState] = useState<boolean>(false);
  const [hideNotes, setHideNotesState] = useState<boolean>(false);

  const setContentAlignment = (alignment: ContentAlignment): void => {
    console.log('[Preferences] Content alignment changed:', alignment);
    setContentAlignmentState(alignment);
  };

  const setTheme = (nextTheme: ThemeMode): void => {
    console.log('[Preferences] Theme changed:', nextTheme);
    setThemeState(nextTheme);
  };

  const setFocusMode = (enabled: boolean): void => {
    console.log('[Preferences] Focus mode changed:', enabled);
    setFocusModeState(enabled);
  };

  const setHideNotes = (hidden: boolean): void => {
    console.log('[Preferences] Hide notes changed:', hidden);
    setHideNotesState(hidden);
  };

  return (
    <PreferencesContext.Provider
      value={{
        contentAlignment,
        setContentAlignment,
        theme,
        setTheme,
        focusMode,
        setFocusMode,
        hideNotes,
        setHideNotes
      }}
    >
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
