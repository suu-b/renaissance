import React, { useEffect, useRef } from 'react';
import Typography from './Typography';
import { usePreferences } from '../../context/PreferencesContext';
import { ContentSize } from '../../types/preferences';
import { FiSliders } from 'react-icons/fi';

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

type PreferencesPopoverProps = {
  isOpen: boolean;
  onClose: () => void;
  onToggle: () => void;
};

export default function PreferencesPopover({
  isOpen,
  onClose,
  onToggle
}: PreferencesPopoverProps): React.JSX.Element {
  const { contentSize, setContentSize } = usePreferences();
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  return (
    <div className="relative inline-block" ref={popoverRef}>
      <button
        onClick={onToggle}
        className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
          isOpen
            ? 'bg-foreground/10 text-foreground'
            : 'hover:bg-foreground/10 text-foreground/70 hover:text-foreground'
        }`}
        title="Preferences"
        aria-label="Preferences"
      >
        <FiSliders className="text-base" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 z-50 w-64 rounded-xl border border-foreground/15 bg-background/95 p-4 shadow-xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
          <div className="mb-3">
            <Typography variant="h4" className="font-semibold text-foreground">
              Preferences
            </Typography>
          </div>

          <Typography variant="p" className="mt-4 mb-2">
            Layout
          </Typography>
          <div className="grid grid-cols-2 gap-3">
            {CONTENT_SIZE_OPTIONS.map((option) => {
              const isSelected = contentSize === option.id;
              return (
                <button
                  key={option.id}
                  onClick={() => setContentSize(option.id)}
                  className={`group relative flex flex-col items-center rounded-lg p-2.5 text-center transition-all ${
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
                  <span className={`text-xs font-medium text-foreground`}>{option.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
