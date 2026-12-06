import React from 'react';
import Typography from '../ui/Typography';
import { FiChevronRight } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import type { GitCommit } from '@renaissance/shared';

type Contribution = {
  id: number;
  name: string;
  message: string;
  time?: string;
  avatar?: string;
};

type StreamProps = {
  contributions?: Contribution[];
  history?: GitCommit[];
  projectId?: string;
  className?: string;
};

export default function Stream({
  contributions,
  history,
  projectId,
  className
}: StreamProps): React.JSX.Element {
  const navigate = useNavigate();

  const handleCommitClick = (hash: string): void => {
    if (!projectId) return;
    navigate(`/project/${projectId}/diff/${hash}`);
  };

  const items: Array<{ key: string; message: string; hash?: string }> =
    history && history.length > 0
      ? history.map((commit) => ({
          key: commit.hash,
          message: commit.message,
          hash: commit.hash
        }))
      : contributions && contributions.length > 0
        ? contributions.map((c) => ({
            key: String(c.id),
            message: c.message
          }))
        : [];

  return (
    <div className={`pt-5 ${className ?? ''}`}>
      <Typography variant="h4" className="mb-5">
        Stream
      </Typography>

      {items.length > 0 ? (
        <div className="max-h-96 overflow-y-auto pr-2">
          {items.map((item, index) => {
            const isLatest = index === 0;
            const isLast = index === items.length - 1;
            const isClickable = Boolean(projectId && item.hash);

            return (
              <div
                key={item.key}
                onClick={() => item.hash && handleCommitClick(item.hash)}
                className={`group relative pl-6 ${isLast ? 'pb-1' : 'pb-5'} ${
                  isClickable ? 'cursor-pointer' : ''
                }`}
              >
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[3.5px] top-3 bottom-0 w-px bg-foreground/15"
                  />
                )}

                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-1.5 h-2 w-2 rounded-full transition-colors ${
                    isLatest
                      ? 'bg-foreground'
                      : 'border border-foreground/45 bg-background group-hover:border-foreground group-hover:bg-foreground/20'
                  }`}
                />

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <Typography
                      variant="muted"
                      className="text-sm font-medium text-foreground/80 group-hover:text-foreground transition-colors leading-snug line-clamp-2"
                    >
                      {item.message}
                    </Typography>

                    {item.hash && (
                      <Typography
                        variant="small"
                        className="text-[11px] font-mono text-foreground/45 group-hover:text-foreground/70 transition-colors mt-1"
                      >
                        {item.hash.slice(0, 7)}
                      </Typography>
                    )}
                  </div>

                  {isClickable && (
                    <FiChevronRight className="mt-0.5 shrink-0 text-sm text-foreground/50 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Typography variant="muted" className="text-foreground/50 py-2">
          No activity yet
        </Typography>
      )}
    </div>
  );
}
