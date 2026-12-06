import React, { useState } from 'react';
import Typography from './Typography';
import { usePreferences } from '../../context/PreferencesContext';
import { ContentAlignment } from '../../types/preferences';
import { FiMoon, FiSliders, FiSun } from 'react-icons/fi';

interface ContentAlignmentOption {
  id: ContentAlignment;
  title: string;
  justifyClass: string;
}

const CONTENT_ALIGNMENT_OPTIONS: ContentAlignmentOption[] = [
  {
    id: 'left',
    title: 'Left',
    justifyClass: 'justify-start'
  },
  {
    id: 'center',
    title: 'Center',
    justifyClass: 'justify-center'
  },
  {
    id: 'right',
    title: 'Right',
    justifyClass: 'justify-end'
  }
];

export default function PreferencesPopover(): React.JSX.Element {
  const {
    contentAlignment,
    setContentAlignment,
    theme,
    setTheme,
    focusMode,
    setFocusMode,
    hideNotes,
    setHideNotes
  } = usePreferences();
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
          <div className="w-72 rounded-md border border-foreground/15 bg-background p-4 shadow-md">
            <div className="mb-3">
              <Typography variant="h4" className="font-semibold text-foreground">
                Preferences
              </Typography>
              <Typography variant="small" className="text-foreground/50 mt-0.5">
                Content alignment
              </Typography>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {CONTENT_ALIGNMENT_OPTIONS.map((option) => {
                const isSelected = contentAlignment === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setContentAlignment(option.id)}
                    aria-pressed={isSelected}
                    className={`group relative flex flex-col items-center rounded-lg p-2 text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-primary/15 text-primary ring-1 ring-primary/40'
                        : 'hover:bg-foreground/5 text-foreground/80'
                    }`}
                  >
                    {/* Diagram to illustrate compact alignment */}
                    <div
                      className={`w-full h-10 rounded-md bg-primary/20 flex items-center ${option.justifyClass} p-1 overflow-hidden mb-1.5`}
                    >
                      <div className="h-full w-1/2 bg-background rounded-xs shadow-xs flex flex-col justify-center px-1 gap-1">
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

            <div className="mt-3 pt-3 flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-foreground">Focus mode</span>
                <Typography variant="small" className="text-foreground/50">
                  {focusMode ? 'Notes dimmed' : 'Normal'}
                </Typography>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={focusMode}
                aria-label="Toggle focus mode"
                title={focusMode ? 'Restore note opacity' : 'Dim sticky notes'}
                onClick={() => setFocusMode(!focusMode)}
                className={`relative inline-flex items-center w-12 h-7 p-1 rounded-full cursor-pointer transition-colors duration-200 ${
                  focusMode ? 'bg-primary' : 'bg-foreground/15'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 rounded-full bg-background shadow-xs transition-transform duration-200 ease-out ${
                    focusMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="mt-3 pt-3 flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-foreground">Hide notes</span>
                <Typography variant="small" className="text-foreground/50">
                  {hideNotes ? 'Hidden' : 'Visible'}
                </Typography>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={hideNotes}
                aria-label="Toggle hide sticky notes"
                title={hideNotes ? 'Show sticky notes' : 'Hide all sticky notes'}
                onClick={() => setHideNotes(!hideNotes)}
                className={`relative inline-flex items-center w-12 h-7 p-1 rounded-full cursor-pointer transition-colors duration-200 ${
                  hideNotes ? 'bg-primary' : 'bg-foreground/15'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 rounded-full bg-background shadow-xs transition-transform duration-200 ease-out ${
                    hideNotes ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
