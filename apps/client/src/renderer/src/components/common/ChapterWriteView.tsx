import React from 'react';
import Typography from '../ui/Typography';
import TextEditor from '../ui/TextEditor';
import { DISPLAY_LIMITS, truncateText } from '../../utils/truncate';

type ChapterWriteViewProps = {
  title: string;
  branchName?: string;
  initialValue: Array<{ type: string; children: Array<{ text: string }> }>;
  onChange: (value: string) => void;
};

export default function ChapterWriteView({
  title,
  branchName,
  initialValue,
  onChange
}: ChapterWriteViewProps): React.JSX.Element {
  const displayTitle = truncateText(title, DISPLAY_LIMITS.chapterName);
  const displayBranch = branchName ? truncateText(branchName, DISPLAY_LIMITS.branchName) : null;

  return (
    <div className="max-w-3xl mx-auto">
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
      </div>

      <div className="leading-relaxed text-lg">
        <div className="min-h-[500px]">
          <TextEditor initialValue={initialValue} onChange={onChange} className="h-full" />
        </div>
      </div>
    </div>
  );
}
