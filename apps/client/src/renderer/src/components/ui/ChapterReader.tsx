import React from 'react';
import Typography from './Typography';
import Button from './Button';
import SlateRenderer from './SlateRenderer';
import { FiArrowLeft, FiArrowRight, FiEdit } from 'react-icons/fi';
import { DISPLAY_LIMITS, truncateText } from '../../utils/truncate';

type EditorNode = {
  type: string;
  children: Array<{ text: string }>;
};

type ChapterReaderProps = {
  title: string;
  branchName?: string;
  content: EditorNode[];
  onPrevious?: () => void;
  onNext?: () => void;
  onEdit?: () => void;
  className?: string;
};

export default function ChapterReader({
  title,
  branchName,
  content,
  onPrevious,
  onNext,
  onEdit,
  className
}: ChapterReaderProps): React.JSX.Element {
  const displayTitle = truncateText(title, DISPLAY_LIMITS.chapterName);
  const displayBranch = branchName ? truncateText(branchName, DISPLAY_LIMITS.branchName) : null;

  return (
    <div className={`max-w-3xl mx-auto ${className ?? ''}`}>
      <div className="mb-8">
        <div className="mb-4 flex items-start min-w-0">
          {branchName && displayBranch && (
            <span
              className="text-sm text-foreground/80 pt-1 shrink-0"
              title={displayBranch.truncated ? branchName : undefined}
            >
              {displayBranch.value}/
            </span>
          )}
          <Typography
            variant="h1"
            className="min-w-0 break-words"
            title={displayTitle.truncated ? title : undefined}
          >
            {displayTitle.value}
          </Typography>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={onPrevious}
            disabled={!onPrevious}
            className="flex items-center gap-2"
          >
            <FiArrowLeft className="text-sm" />
            Previous
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onNext}
            disabled={!onNext}
            className="flex items-center gap-2"
          >
            Next
            <FiArrowRight className="text-sm" />
          </Button>
          {onEdit && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onEdit}
              className="flex items-center gap-2"
            >
              <FiEdit className="text-sm" />
              Edit
            </Button>
          )}
        </div>
      </div>

      {/* Chapter Content */}
      <div className="leading-relaxed text-lg min-h-[50vh]">
        <SlateRenderer content={content} />
      </div>

      {/* Chapter Footer Navigation */}
      <div className="mt-12 pt-8 border-t border-foreground/10 flex justify-between items-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={onPrevious}
          disabled={!onPrevious}
          className="flex items-center gap-2"
        >
          <FiArrowLeft className="text-sm" />
          Previous Chapter
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onNext}
          disabled={!onNext}
          className="flex items-center gap-2"
        >
          Next Chapter
          <FiArrowRight className="text-sm" />
        </Button>
      </div>
    </div>
  );
}
