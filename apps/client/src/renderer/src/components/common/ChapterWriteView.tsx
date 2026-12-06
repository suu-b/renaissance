import React from 'react';
import Typography from '../ui/Typography';
import TextEditor from '../ui/TextEditor';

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
  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <div className="mb-4 flex items-start min-w-0">
          {branchName && (
            <span className="text-sm text-foreground/80 pt-1 shrink-0">{branchName}/</span>
          )}
          <Typography variant="h1" className="min-w-0">
            {title}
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
