import React from 'react';
import type { DiffFileStatus, FileDiffObject } from '@renaissance/shared';
import { FiChevronDown } from 'react-icons/fi';
import DiffRenderer from './DiffRenderer';
import Typography from './Typography';

export interface DiffAccordionItem {
  id: string;
  title: string;
  status?: DiffFileStatus;
  diff?: FileDiffObject;
}

export interface DiffAccordionProps {
  items: DiffAccordionItem[];
  expandedId: string | null;
  onToggle: (id: string) => void;
  listClassName?: string;
  contentClassName?: string;
  missingDiffMessage?: string;
}

function getStatusBadgeClass(status?: DiffFileStatus): string {
  if (status === 'added') {
    return 'bg-emerald-500/10 text-emerald-700';
  }
  if (status === 'deleted') {
    return 'bg-red-500/10 text-red-700';
  }
  return 'bg-foreground/[0.06] text-foreground/65';
}

function getStatusLabel(status?: DiffFileStatus): string {
  if (status === 'added') {
    return 'Added';
  }
  if (status === 'deleted') {
    return 'Deleted';
  }
  return 'Edited';
}

export default function DiffAccordion({
  items,
  expandedId,
  onToggle,
  listClassName = '',
  contentClassName = 'px-5 pb-5 pt-2',
  missingDiffMessage = 'No diff preview available for this item.'
}: DiffAccordionProps): React.JSX.Element {
  return (
    <div className={`space-y-3 ${listClassName}`.trim()}>
      {items.map((item) => {
        const isExpanded = expandedId === item.id;

        return (
          <div key={item.id} className="rounded-md bg-foreground/[0.03] overflow-hidden">
            <button
              type="button"
              onClick={() => onToggle(item.id)}
              aria-expanded={isExpanded}
              className={`w-full px-5 py-4 flex items-center justify-between gap-4 transition-colors text-left cursor-pointer ${
                isExpanded ? 'bg-foreground/[0.04]' : 'hover:bg-foreground/[0.05]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Typography variant="p" className="font-medium truncate">
                  {item.title}
                </Typography>
                <span
                  className={`text-xs font-medium px-2.5 py-0.5 rounded-full shrink-0 ${getStatusBadgeClass(
                    item.status
                  )}`}
                >
                  {getStatusLabel(item.status)}
                </span>
              </div>

              <FiChevronDown
                className={`w-4 h-4 shrink-0 text-foreground/50 transition-transform duration-150 ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isExpanded && (
              <div className={contentClassName}>
                {item.diff ? (
                  <DiffRenderer
                    status={item.diff.status}
                    filePath={item.diff.filePath}
                    beforeContent={item.diff.beforeContent}
                    afterContent={item.diff.afterContent}
                    beforeText={item.diff.beforeText}
                    afterText={item.diff.afterText}
                    rawDiff={item.diff.diff}
                  />
                ) : (
                  <Typography variant="p" className="text-foreground/60 py-4 text-center text-sm">
                    {missingDiffMessage}
                  </Typography>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
