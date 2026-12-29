import React from 'react';
import {
  FiBold,
  FiCode,
  FiItalic,
  FiRotateCcw,
  FiRotateCw,
  FiUnderline
} from 'react-icons/fi';
import { LuList, LuListOrdered } from 'react-icons/lu';
import { HistoryEditor } from 'slate-history';
import { useSlate } from 'slate-react';
import { isBlockActive, isMarkActive, toggleBlock, toggleMark } from './slateUtils';
import type { CustomEditor } from '../../types/slate';

type TextEditorToolbarProps = {
  editor?: CustomEditor;
};

type ToolbarButtonProps = {
  onClick: () => void;
  active?: boolean;
  isToggle?: boolean;
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
};

function ToolbarButton({
  onClick,
  active = false,
  isToggle = false,
  disabled = false,
  label,
  children
}: ToolbarButtonProps): React.JSX.Element {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={isToggle ? active : undefined}
      aria-disabled={disabled || undefined}
      onMouseDown={(e) => {
        e.preventDefault();
        if (!disabled) {
          onClick();
        }
      }}
      onClick={(e) => {
        e.preventDefault();
        if (e.detail === 0 && !disabled) {
          onClick();
        }
      }}
      className={`min-w-7 min-h-7 px-2 py-1 rounded-md transition-colors duration-150 flex items-center justify-center text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
        isToggle
          ? 'text-foreground/55 hover:text-foreground hover:bg-foreground/[0.06] aria-pressed:bg-foreground/[0.09] aria-pressed:text-foreground'
          : 'text-foreground/55 hover:text-foreground hover:bg-foreground/[0.06]'
      } ${disabled ? 'opacity-25 cursor-default pointer-events-none' : 'cursor-pointer'}`}
    >
      {children}
    </button>
  );
}

export default function TextEditorToolbar({
  editor: propEditor
}: TextEditorToolbarProps): React.JSX.Element {
  const slateEditor = useSlate();
  const editor = (propEditor || slateEditor) as CustomEditor;

  const handleUndo = (): void => {
    HistoryEditor.undo(editor);
  };

  const handleRedo = (): void => {
    HistoryEditor.redo(editor);
  };

  const canUndo = HistoryEditor.isHistoryEditor(editor) && editor.history.undos.length > 0;
  const canRedo = HistoryEditor.isHistoryEditor(editor) && editor.history.redos.length > 0;

  return (
    <div
      role="toolbar"
      aria-label="Text formatting"
      className="flex flex-wrap items-center gap-1 px-2 py-1.5 mb-5 bg-foreground/[0.025] rounded-md select-none"
    >
      <div role="group" aria-label="History" className="flex items-center gap-0.5">
        <ToolbarButton onClick={handleUndo} disabled={!canUndo} label="Undo (Ctrl+Z)">
          <FiRotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton onClick={handleRedo} disabled={!canRedo} label="Redo (Ctrl+Y)">
          <FiRotateCw className="w-3.5 h-3.5" aria-hidden="true" />
        </ToolbarButton>
      </div>

      <span
        role="separator"
        aria-orientation="vertical"
        className="w-px h-4 bg-foreground/10 mx-1"
      />

      <div role="group" aria-label="Text styles" className="flex items-center gap-0.5">
        <ToolbarButton
          isToggle
          onClick={() => toggleMark(editor, 'bold')}
          active={isMarkActive(editor, 'bold')}
          label="Bold (Ctrl+B)"
        >
          <FiBold className="w-3.5 h-3.5" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          isToggle
          onClick={() => toggleMark(editor, 'italic')}
          active={isMarkActive(editor, 'italic')}
          label="Italic (Ctrl+I)"
        >
          <FiItalic className="w-3.5 h-3.5" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          isToggle
          onClick={() => toggleMark(editor, 'underline')}
          active={isMarkActive(editor, 'underline')}
          label="Underline (Ctrl+U)"
        >
          <FiUnderline className="w-3.5 h-3.5" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          isToggle
          onClick={() => toggleMark(editor, 'code')}
          active={isMarkActive(editor, 'code')}
          label="Inline Code"
        >
          <span className="text-[11px] font-mono">&lt;&gt;</span>
        </ToolbarButton>
      </div>

      <span
        role="separator"
        aria-orientation="vertical"
        className="w-px h-4 bg-foreground/10 mx-1"
      />

      <div role="group" aria-label="Block format" className="flex items-center gap-0.5">
        <ToolbarButton
          isToggle
          onClick={() => toggleBlock(editor, 'heading1')}
          active={isBlockActive(editor, 'heading1')}
          label="Heading 1"
        >
          <span className="text-[11px] font-semibold">H1</span>
        </ToolbarButton>
        <ToolbarButton
          isToggle
          onClick={() => toggleBlock(editor, 'heading2')}
          active={isBlockActive(editor, 'heading2')}
          label="Heading 2"
        >
          <span className="text-[11px] font-semibold">H2</span>
        </ToolbarButton>
        <ToolbarButton
          isToggle
          onClick={() => toggleBlock(editor, 'heading3')}
          active={isBlockActive(editor, 'heading3')}
          label="Heading 3"
        >
          <span className="text-[11px] font-semibold">H3</span>
        </ToolbarButton>
        <ToolbarButton
          isToggle
          onClick={() => toggleBlock(editor, 'paragraph')}
          active={isBlockActive(editor, 'paragraph')}
          label="Paragraph"
        >
          <span className="text-[11px] font-medium">P</span>
        </ToolbarButton>
        <ToolbarButton
          isToggle
          onClick={() => toggleBlock(editor, 'code-block')}
          active={isBlockActive(editor, 'code-block')}
          label="Code Block"
        >
          <FiCode className="w-3.5 h-3.5" aria-hidden="true" />
        </ToolbarButton>
      </div>

      <span
        role="separator"
        aria-orientation="vertical"
        className="w-px h-4 bg-foreground/10 mx-1"
      />

      <div role="group" aria-label="Lists" className="flex items-center gap-0.5">
        <ToolbarButton
          isToggle
          onClick={() => toggleBlock(editor, 'numbered-list')}
          active={isBlockActive(editor, 'numbered-list')}
          label="Numbered List"
        >
          <LuListOrdered className="w-3.5 h-3.5" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          isToggle
          onClick={() => toggleBlock(editor, 'bulleted-list')}
          active={isBlockActive(editor, 'bulleted-list')}
          label="Bulleted List"
        >
          <LuList className="w-3.5 h-3.5" aria-hidden="true" />
        </ToolbarButton>
      </div>
    </div>
  );
}
