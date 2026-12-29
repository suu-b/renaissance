import React, { useEffect, useId, useRef, useState } from 'react';
import { FiPlus, FiX } from 'react-icons/fi';
import type { NoteColor, NoteObject } from '@renaissance/shared';
import { notesClient } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import Button from '../ui/Button';
import Label from '../ui/Label';
import Typography from '../ui/Typography';
import { useToast } from '../ui/Toast';

export type StickyNoteColor = NoteColor;
export type StickyNote = NoteObject;

interface ColorTheme {
  label: string;
  cardBg: string;
  swatchBg: string;
  pinBg: string;
}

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

function getNoteTilt(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return TILT_SEQUENCE[hash % TILT_SEQUENCE.length];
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
  const tilt = getNoteTilt(note.id);

  return (
    <article
      style={
        {
          '--note-tilt': `${tilt}deg`,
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
  const { user } = useAuth();
  const { currentWorkspace } = useWorkspace();
  const { toast } = useToast();
  const { contentAlignment, focusMode, hideNotes } = usePreferences();
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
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
    if (!user?.id || !currentWorkspace?.id) {
      setNotes([]);
      return;
    }

    let active = true;

    void notesClient
      .list(currentWorkspace.id, user.id)
      .then((fetched) => {
        if (active) {
          setNotes(fetched);
        }
      })
      .catch((error) => {
        console.error('Failed to load sticky notes:', error);
        if (active) {
          toast.error(error instanceof Error ? error.message : 'Failed to load sticky notes');
        }
      });

    return () => {
      active = false;
    };
  }, [user?.id, currentWorkspace?.id, toast]);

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

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (isSubmitting) return;

    const validationError = validateContent(content);
    setContentTouched(true);
    setContentError(validationError);

    if (validationError) {
      contentInputRef.current?.focus();
      return;
    }

    if (!currentWorkspace?.id) {
      toast.error('Select a workspace before pinning a note');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await notesClient.create({
        workspaceId: currentWorkspace.id,
        title: title.trim(),
        content: content.trim(),
        color
      });
      setNotes((prev) => [...prev, created]);
      closePopover();
    } catch (error) {
      console.error('Failed to create sticky note:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to save sticky note');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveNote = async (id: string): Promise<void> => {
    try {
      await notesClient.delete(id);
      setNotes((prev) => prev.filter((note) => note.id !== id));
    } catch (error) {
      console.error('Failed to delete sticky note:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to remove sticky note');
    }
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
        disabled={!currentWorkspace?.id}
        aria-expanded={isComposerOpen}
        aria-controls={popoverId}
        aria-label="Add sticky note"
        title={currentWorkspace?.id ? 'Pin a sticky note' : 'Select a workspace to pin notes'}
        className={`fixed bottom-6 right-6 z-40 w-11 h-11 rounded-full flex items-center justify-center bg-background text-foreground shadow-[0_6px_20px_rgba(28,28,28,0.12)] ring-1 ring-foreground/10 hover:ring-foreground/25 hover:scale-105 active:scale-95 transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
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
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              className="min-w-0 px-4 py-2 text-xs"
            >
              {isSubmitting ? 'Pinning...' : 'Pin note'}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
