import React, { useEffect, useId, useRef, useState } from 'react';
import { FiPlus, FiX } from 'react-icons/fi';
import { usePreferences } from '../../context/PreferencesContext';
import Button from '../ui/Button';
import Label from '../ui/Label';
import Typography from '../ui/Typography';

export type StickyNoteColor = 'butter' | 'sky' | 'sage' | 'blush';
export type StickyNoteSide = 'left' | 'right';

export interface StickyNote {
  id: string;
  title: string;
  content: string;
  color: StickyNoteColor;
  tilt: number;
  side: StickyNoteSide;
  createdAt: string;
}

interface ColorTheme {
  label: string;
  cardBg: string;
  swatchBg: string;
  pinBg: string;
}

const STORAGE_KEY = 'renaissance.dashboard.stickyNotes.v1';

const COLOR_THEMES: Record<StickyNoteColor, ColorTheme> = {
  butter: {
    label: 'Warm cream',
    cardBg: 'bg-[#fdf3c8]',
    swatchBg: 'bg-[#f6df87]',
    pinBg: 'bg-[#d97757]'
  },
  sky: {
    label: 'Powder blue',
    cardBg: 'bg-[#e3f1fa]',
    swatchBg: 'bg-[#9bcded]',
    pinBg: 'bg-[#3b7ea1]'
  },
  sage: {
    label: 'Soft sage',
    cardBg: 'bg-[#e4f2e7]',
    swatchBg: 'bg-[#9ed1aa]',
    pinBg: 'bg-[#4c8565]'
  },
  blush: {
    label: 'Dusty rose',
    cardBg: 'bg-[#fbe8ea]',
    swatchBg: 'bg-[#f1b6be]',
    pinBg: 'bg-[#b85c6a]'
  }
};

const COLOR_OPTIONS: StickyNoteColor[] = ['butter', 'sky', 'sage', 'blush'];

const TILT_SEQUENCE = [-2.6, 2.4, 1.9, -2.2, -1.6, 2.8, 1.4, -2.9];

const DUMMY_NOTES: StickyNote[] = [
  {
    id: 'dummy-note-1',
    title: 'Chapter 3 pacing',
    content: 'Trim the harbour arrival scene so the letter reveal lands before dusk.',
    color: 'butter',
    tilt: -2.5,
    side: 'left',
    createdAt: '2026-12-06T09:00:00.000Z'
  },
  {
    id: 'dummy-note-2',
    title: 'Character detail',
    content: 'Elena always checks her pocket watch twice whenever she is nervous.',
    color: 'sky',
    tilt: 2.7,
    side: 'right',
    createdAt: '2026-12-06T09:05:00.000Z'
  },
  {
    id: 'dummy-note-3',
    title: 'Continuity check',
    content: 'Confirm whether the winter storm hits before or after the council vote.',
    color: 'sage',
    tilt: 2.0,
    side: 'left',
    createdAt: '2026-12-06T09:10:00.000Z'
  },
  {
    id: 'dummy-note-4',
    title: 'Sensory notes',
    content: 'Rain on cobblestones, wet wool, brass lantern glow by the corner café.',
    color: 'blush',
    tilt: -2.2,
    side: 'right',
    createdAt: '2026-12-06T09:15:00.000Z'
  }
];

function isValidColor(value: unknown): value is StickyNoteColor {
  return value === 'butter' || value === 'sky' || value === 'sage' || value === 'blush';
}

function loadInitialNotes(): StickyNote[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DUMMY_NOTES;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DUMMY_NOTES;
    const valid = parsed.filter(
      (item): item is StickyNote =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as StickyNote).id === 'string' &&
        typeof (item as StickyNote).title === 'string' &&
        typeof (item as StickyNote).content === 'string' &&
        isValidColor((item as StickyNote).color) &&
        typeof (item as StickyNote).tilt === 'number' &&
        ((item as StickyNote).side === 'left' || (item as StickyNote).side === 'right')
    );
    return valid;
  } catch {
    return DUMMY_NOTES;
  }
}

interface StickyNoteCardProps {
  note: StickyNote;
  className?: string;
  onRemove: (id: string) => void;
}

function StickyNoteCard({
  note,
  className = '',
  onRemove
}: StickyNoteCardProps): React.JSX.Element {
  const theme = COLOR_THEMES[note.color];

  return (
    <article
      style={
        {
          '--note-tilt': `${note.tilt}deg`,
          transformOrigin: 'top center'
        } as React.CSSProperties
      }
      className={`pointer-events-auto group relative w-full max-w-[214px] ${className} ${theme.cardBg} rounded-[3px] px-4 pt-5 pb-4 text-[#1c1c1c] shadow-[0_6px_18px_rgba(28,28,28,0.06),0_1px_3px_rgba(28,28,28,0.04)] transition-all duration-200 ease-out [transform:rotate(var(--note-tilt))] hover:[transform:rotate(0deg)_translateY(-2px)] hover:shadow-[0_12px_26px_rgba(28,28,28,0.1)] focus-within:[transform:rotate(0deg)_translateY(-2px)]`}
    >
      <span
        aria-hidden="true"
        className={`absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full ${theme.pinBg} shadow-[0_2px_3px_rgba(28,28,28,0.28)] ring-2 ring-white/70`}
      />

      <button
        type="button"
        onClick={() => onRemove(note.id)}
        aria-label={note.title ? `Remove note ${note.title}` : 'Remove sticky note'}
        title="Unpin note"
        className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center text-[#1c1c1c]/45 hover:text-[#1c1c1c] hover:bg-black/5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1c1c1c]/60"
      >
        <FiX className="w-3.5 h-3.5" />
      </button>

      {note.title && (
        <Typography
          variant="small"
          className="font-semibold text-[#1c1c1c] pr-5 mb-1.5 leading-snug"
        >
          {note.title}
        </Typography>
      )}

      <Typography
        variant="small"
        className="text-[#1c1c1c]/80 text-[12.5px] leading-relaxed whitespace-pre-wrap break-words"
      >
        {note.content}
      </Typography>
    </article>
  );
}

export default function StickyNotesBoard(): React.JSX.Element | null {
  const { contentAlignment, focusMode, hideNotes } = usePreferences();
  const [notes, setNotes] = useState<StickyNote[]>(loadInitialNotes);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState<StickyNoteColor>('butter');
  const [contentTouched, setContentTouched] = useState(false);
  const [contentError, setContentError] = useState<string | null>(null);

  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const contentInputRef = useRef<HTMLTextAreaElement>(null);
  const titleInputId = useId();
  const contentInputId = useId();
  const contentErrorId = useId();
  const composerHeadingId = useId();
  const popoverId = useId();

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [notes]);

  const resetForm = (): void => {
    setTitle('');
    setContent('');
    setColor('butter');
    setContentTouched(false);
    setContentError(null);
  };

  const closePopover = (): void => {
    popoverRef.current?.hidePopover();
  };

  const handleToggleComposer = (): void => {
    popoverRef.current?.togglePopover();
  };

  const handlePopoverToggle = (event: React.ToggleEvent<HTMLDivElement>): void => {
    const nextOpen = event.newState === 'open';
    setIsComposerOpen(nextOpen);

    if (nextOpen) {
      window.requestAnimationFrame(() => {
        titleInputRef.current?.focus();
      });
    } else {
      resetForm();
      triggerRef.current?.focus();
    }
  };

  const validateContent = (value: string): string | null => {
    if (!value.trim()) {
      return 'Write a short note before pinning it to your board.';
    }
    return null;
  };

  const handleContentBlur = (): void => {
    setContentTouched(true);
    setContentError(validateContent(content));
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>): void => {
    const nextValue = e.target.value;
    setContent(nextValue);
    if (contentError && nextValue.trim()) {
      setContentError(null);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const validationError = validateContent(content);
    setContentTouched(true);
    setContentError(validationError);

    if (validationError) {
      contentInputRef.current?.focus();
      return;
    }

    const leftCount = notes.filter((n) => n.side === 'left').length;
    const rightCount = notes.filter((n) => n.side === 'right').length;
    const nextSide: StickyNoteSide = leftCount <= rightCount ? 'left' : 'right';
    const nextTilt = TILT_SEQUENCE[notes.length % TILT_SEQUENCE.length];

    const newNote: StickyNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      content: content.trim(),
      color,
      tilt: nextTilt,
      side: nextSide,
      createdAt: new Date().toISOString()
    };

    setNotes((prev) => [...prev, newNote]);
    closePopover();
  };

  const handleRemoveNote = (id: string): void => {
    setNotes((prev) => prev.filter((note) => note.id !== id));
  };

  const leftNotes = notes.filter((_, index) => index % 2 === 0);
  const rightNotes = notes.filter((_, index) => index % 2 === 1);
  const focusNoteClass = focusMode
    ? 'opacity-25 hover:opacity-100 focus-within:opacity-100'
    : 'opacity-100';

  if (hideNotes) {
    return null;
  }

  return (
    <>
      {contentAlignment === 'center' && (
        <>
          <aside
            aria-label="Sticky notes on left board margin"
            className="hidden lg:flex flex-col gap-7 absolute top-0 left-0 w-1/4 max-h-full overflow-y-auto px-5 xl:px-8 pt-12 pb-16 pointer-events-none z-10"
          >
            {leftNotes.map((note, index) => (
              <StickyNoteCard
                key={note.id}
                note={note}
                className={`${index % 2 === 0 ? 'self-start' : 'self-end'} ${focusNoteClass}`}
                onRemove={handleRemoveNote}
              />
            ))}
          </aside>

          <aside
            aria-label="Sticky notes on right board margin"
            className="hidden lg:flex flex-col gap-7 absolute top-0 right-0 w-1/4 max-h-full overflow-y-auto px-5 xl:px-8 pt-10 pb-20 pointer-events-none z-10"
          >
            {rightNotes.map((note, index) => (
              <StickyNoteCard
                key={note.id}
                note={note}
                className={`${index % 2 === 0 ? 'self-start' : 'self-end'} ${focusNoteClass}`}
                onRemove={handleRemoveNote}
              />
            ))}
          </aside>
        </>
      )}

      {contentAlignment === 'left' && (
        <aside
          aria-label="Sticky notes on right board space"
          className="hidden lg:grid grid-cols-2 gap-6 items-start justify-items-center absolute top-0 left-1/2 w-1/2 max-h-full overflow-y-auto px-8 xl:px-12 pt-12 pb-24 pointer-events-none z-10"
        >
          {notes.map((note, index) => (
            <StickyNoteCard
              key={note.id}
              note={note}
              className={`${index % 2 === 1 ? 'mt-6' : ''} ${focusNoteClass}`}
              onRemove={handleRemoveNote}
            />
          ))}
        </aside>
      )}

      {contentAlignment === 'right' && (
        <aside
          aria-label="Sticky notes on left board space"
          className="hidden lg:grid grid-cols-2 gap-6 items-start justify-items-center absolute top-0 left-0 w-1/2 max-h-full overflow-y-auto px-8 xl:px-12 pt-12 pb-24 pointer-events-none z-10"
        >
          {notes.map((note, index) => (
            <StickyNoteCard
              key={note.id}
              note={note}
              className={`${index % 2 === 1 ? 'mt-6' : ''} ${focusNoteClass}`}
              onRemove={handleRemoveNote}
            />
          ))}
        </aside>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggleComposer}
        aria-expanded={isComposerOpen}
        aria-controls={popoverId}
        aria-label="Add sticky note"
        title="Pin a sticky note"
        className={`fixed bottom-6 right-6 z-40 w-11 h-11 rounded-full flex items-center justify-center bg-background text-foreground shadow-[0_6px_20px_rgba(28,28,28,0.12)] ring-1 ring-foreground/10 hover:ring-foreground/25 hover:scale-105 active:scale-95 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          isComposerOpen
            ? 'rotate-45 bg-foreground text-background opacity-100'
            : focusMode
              ? 'opacity-35 hover:opacity-100 focus-visible:opacity-100'
              : 'opacity-100'
        }`}
      >
        <FiPlus className="w-5 h-5" />
      </button>

      <div
        ref={popoverRef}
        id={popoverId}
        popover="auto"
        onToggle={handlePopoverToggle}
        role="dialog"
        aria-labelledby={composerHeadingId}
        className="fixed inset-auto bottom-20 right-6 m-0 border-0 w-80 max-w-[calc(100vw-3rem)] rounded-xl bg-background text-foreground p-5 shadow-[0_16px_40px_rgba(28,28,28,0.14)] ring-1 ring-foreground/10"
      >
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-labelledby={composerHeadingId}
          className="space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id={composerHeadingId} className="text-base font-semibold text-foreground">
              Pin a sticky note
            </h2>
            <button
              type="button"
              onClick={closePopover}
              aria-label="Close sticky note composer"
              className="w-7 h-7 rounded-full flex items-center justify-center text-foreground/50 hover:text-foreground hover:bg-foreground/5 transition-colors cursor-pointer"
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={titleInputId} className="text-xs font-medium text-foreground/80">
              Heading <span className="text-foreground/45 font-normal">(optional)</span>
            </Label>
            <input
              ref={titleInputRef}
              id={titleInputId}
              name="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Chapter 4 thread"
              className="w-full bg-transparent border border-border rounded-lg font-sans text-sm px-3 py-2 transition-[border-color,box-shadow] duration-200 ease-out focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_rgba(155,205,237,0.2)] placeholder:text-muted placeholder:opacity-60"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={contentInputId} className="text-xs font-medium text-foreground/80">
              Note{' '}
              <span aria-hidden="true" className="text-red-500">
                *
              </span>
            </Label>
            <textarea
              ref={contentInputRef}
              id={contentInputId}
              name="content"
              rows={3}
              required
              value={content}
              onChange={handleContentChange}
              onBlur={handleContentBlur}
              placeholder="Jot down a quick reminder or plot detail..."
              aria-invalid={contentTouched && Boolean(contentError)}
              aria-describedby={contentTouched && contentError ? contentErrorId : undefined}
              className={`w-full bg-transparent border rounded-lg font-sans text-sm px-3 py-2 transition-[border-color,box-shadow] duration-200 ease-out focus:outline-none resize-y min-h-[84px] leading-relaxed placeholder:text-muted placeholder:opacity-60 ${
                contentTouched && contentError
                  ? 'border-red-500/70 focus:border-red-500 focus:shadow-[0_0_0_3px_rgba(239,68,68,0.2)]'
                  : 'border-border focus:border-primary focus:shadow-[0_0_0_3px_rgba(155,205,237,0.2)]'
              }`}
            />
            {contentTouched && contentError && (
              <p id={contentErrorId} aria-live="polite" className="text-xs text-red-600 mt-0.5">
                {contentError}
              </p>
            )}
          </div>

          <fieldset className="border-0 p-0 m-0">
            <legend className="text-xs font-medium text-foreground/80 mb-2">Paper tint</legend>
            <div className="flex items-center gap-3">
              {COLOR_OPTIONS.map((option) => {
                const optionTheme = COLOR_THEMES[option];
                const isSelected = color === option;

                return (
                  <label
                    key={option}
                    className="relative flex items-center justify-center cursor-pointer"
                    title={optionTheme.label}
                  >
                    <input
                      type="radio"
                      name="color"
                      value={option}
                      checked={isSelected}
                      onChange={() => setColor(option)}
                      aria-label={optionTheme.label}
                      className="sr-only peer"
                    />
                    <span
                      className={`w-7 h-7 rounded-full ${optionTheme.swatchBg} transition-transform duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${
                        isSelected
                          ? 'ring-2 ring-foreground/60 ring-offset-2 ring-offset-background scale-105'
                          : 'hover:scale-105 opacity-85 hover:opacity-100'
                      }`}
                    />
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={closePopover}
              className="px-3 py-1.5 text-xs font-medium text-foreground/60 hover:text-foreground transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <Button type="submit" variant="primary" size="sm" className="min-w-0 px-4 py-2 text-xs">
              Pin note
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
