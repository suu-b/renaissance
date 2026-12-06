import React, { useState } from 'react';
import Typography from './Typography';
import { usePreferences } from '../../context/PreferencesContext';
import { ContentSize } from '../../types/preferences';
import { FiMoon, FiSliders, FiSun } from 'react-icons/fi';

interface ContentSizeOption {
  id: ContentSize;
  title: string;
  contentWidthPercent: string;
}

const CONTENT_SIZE_OPTIONS: ContentSizeOption[] = [
  {
    id: 'compact',
    title: 'Compact',
    contentWidthPercent: 'w-1/2'
  },
  {
    id: 'wide',
    title: 'Wide',
    contentWidthPercent: 'w-[85%]'
  }
];

export default function PreferencesPopover(): React.JSX.Element {
  const { contentSize, setContentSize, theme, setTheme } = usePreferences();
  const [isOpen, setIsOpen] = useState(false);
  const isDark = theme === 'dark';

  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <button
        type="button"
        className={`w-8 h-8 flex items-center justify-center rounded transition-colors cursor-pointer ${
          isOpen
            ? 'bg-foreground/10 text-foreground'
            : 'hover:bg-foreground/10 text-foreground/70 hover:text-foreground'
        }`}
        title="Preferences"
        aria-label="Preferences"
        aria-expanded={isOpen}
      >
        <FiSliders className="text-base" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full pt-1.5 z-50">
          <div className="w-64 rounded-md border border-foreground/15 bg-background p-4 shadow-md">
            <div className="mb-3">
              <Typography variant="h4" className="font-semibold text-foreground">
                Preferences
              </Typography>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {CONTENT_SIZE_OPTIONS.map((option) => {
                const isSelected = contentSize === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setContentSize(option.id)}
                    className={`group relative flex flex-col items-center rounded-lg p-2.5 text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-primary/10 text-primary'
                        : 'hover:bg-foreground/5 text-foreground/80'
                    }`}
                  >
                    {/* Diagram to illustrate the content size */}
                    <div className="w-full h-11 rounded-md bg-primary/20 flex items-center justify-center p-1.5 overflow-hidden mb-2">
                      <div
                        className={`h-full ${option.contentWidthPercent} bg-background rounded-xs shadow-xs flex flex-col justify-center px-1 gap-1`}
                      >
                        <div className="h-1 w-full bg-foreground/20 rounded-full" />
                        <div className="h-1 w-2/3 bg-foreground/15 rounded-full" />
                      </div>
                    </div>
                    <span className="text-xs font-medium text-foreground">{option.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-3 flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-foreground">Appearance</span>
                <Typography variant="small" className="text-foreground/50">
                  {isDark ? 'Dark' : 'Light'}
                </Typography>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label="Toggle light and dark theme"
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                onClick={() => setTheme(isDark ? 'light' : 'dark')}
                className="relative inline-flex items-center justify-between w-16 h-8 p-1 rounded-full bg-primary/20 cursor-pointer transition-colors"
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-background shadow-xs transition-transform duration-200 ease-out ${
                    isDark ? 'translate-x-8' : 'translate-x-0'
                  }`}
                />
                <span
                  className={`relative z-10 w-6 h-6 flex items-center justify-center transition-colors ${
                    !isDark ? 'text-foreground' : 'text-foreground/45'
                  }`}
                >
                  <FiSun className="w-3.5 h-3.5" />
                </span>
                <span
                  className={`relative z-10 w-6 h-6 flex items-center justify-center transition-colors ${
                    isDark ? 'text-foreground' : 'text-foreground/45'
                  }`}
                >
                  <FiMoon className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
