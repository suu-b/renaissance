import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Page from '@renderer/components/layout/Page';
import BackLink from '@renderer/components/ui/BackLink';
import Typography from '@renderer/components/ui/Typography';
import { usePreferences } from '@renderer/context/PreferencesContext';
import { useToast } from '@renderer/components/ui/Toast';
import { projectsClient } from '@renderer/api';

type CommitDiffData = {
  diff: string;
  hash: string;
  files: string[];
};

function extractChangedFiles(diff: string): string[] {
  const matches = diff.matchAll(/^diff --git a\/.+? b\/(.+)$/gm);
  return Array.from(matches, (m) => m[1]);
}

export default function CommitDiff(): React.JSX.Element {
  const { projectId, hash } = useParams<{
    projectId: string;
    hash: string;
  }>();
  const { contentSize } = usePreferences();
  const { toast } = useToast();

  const [diffData, setDiffData] = useState<CommitDiffData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDiff = async (): Promise<void> => {
      if (!projectId || !hash) {
        toast.error('Missing required parameters');
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const result = await projectsClient.getCommitDiff(projectId, hash);

        if (!result || !result.diff) {
          throw new Error('No diff data received');
        }

        setDiffData({
          diff: result.diff,
          hash,
          files: extractChangedFiles(result.diff)
        });
      } catch (error) {
        console.error('Failed to fetch commit diff:', error);
        toast.error(error instanceof Error ? error.message : 'Failed to load commit diff');
      } finally {
        setLoading(false);
      }
    };

    fetchDiff();
  }, [projectId, hash, toast]);

  const parseDiff = (diff: string): Array<{ type: string; content: string; key: number }> => {
    const lines = diff.split('\n');
    const parsedLines = lines.map((line, index) => {
      const trimmedLine = line.trim();
      if (
        trimmedLine.startsWith('commit ') ||
        trimmedLine.startsWith('Author:') ||
        trimmedLine.startsWith('Date:') ||
        trimmedLine.startsWith('+++') ||
        trimmedLine.startsWith('---') ||
        trimmedLine.startsWith('@@')
      ) {
        return { type: 'header', content: line, key: index };
      } else if (trimmedLine.startsWith('+') && !trimmedLine.startsWith('+++')) {
        return { type: 'addition', content: line, key: index };
      } else if (trimmedLine.startsWith('-') && !trimmedLine.startsWith('---')) {
        return { type: 'deletion', content: line, key: index };
      } else {
        return { type: 'context', content: line, key: index };
      }
    });
    return parsedLines;
  };

  return (
    <Page variant={contentSize}>
      <div className="mb-6">
        <BackLink fallbackPath={`/project/${projectId}`} />
      </div>

      <div className="mb-6">
        <Typography variant="h2" className="text-foreground">
          Milestone Diff
        </Typography>
        <Typography variant="small" className="text-muted-foreground mt-1">
          {hash ? `Milestone: ${hash.slice(0, 8)}...` : 'Unknown commit'}
        </Typography>
      </div>

      {loading && (
        <div className="py-10 text-center text-muted-foreground">Loading milestone diff...</div>
      )}

      {!loading && !diffData && (
        <div className="py-10 text-center text-muted-foreground">No diff data available.</div>
      )}

      {!loading && diffData && (
        <div className="space-y-4">
          <div className="rounded-lg border border-foreground/15 bg-background overflow-hidden">
            <div className="border-b border-foreground/10 bg-muted/30 px-4 py-3">
              <Typography variant="small" className="text-foreground/70">
                {diffData.files.length > 0
                  ? `Files: ${diffData.files.join(', ')}`
                  : `Commit: ${diffData.hash.slice(0, 8)}`}
              </Typography>
            </div>
            <div className="p-4 max-h-[600px] overflow-auto">
              <div className="font-mono text-sm whitespace-pre-wrap">
                {parseDiff(diffData.diff).map((line) => (
                  <div
                    key={line.key}
                    className={`py-0.5 px-1 ${
                      line.type === 'addition'
                        ? 'bg-green-50 text-green-700'
                        : line.type === 'deletion'
                          ? 'bg-red-50 text-red-700'
                          : line.type === 'header'
                            ? 'bg-blue-50 text-blue-700 font-semibold'
                            : 'text-foreground/80'
                    }`}
                  >
                    {line.content || '\u00A0'}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
