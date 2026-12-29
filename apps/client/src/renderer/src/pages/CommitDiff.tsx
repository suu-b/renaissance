import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { ChapterObject, CommitDiffResponseObject } from '@renaissance/shared';
import Page from '@renderer/components/layout/Page';
import BackLink from '@renderer/components/ui/BackLink';
import Typography from '@renderer/components/ui/Typography';
import DiffAccordion from '@renderer/components/ui/DiffAccordion';
import DiffRenderer from '@renderer/components/ui/DiffRenderer';
import { useProject } from '@renderer/context/ProjectContext';
import { useBreadcrumb } from '@renderer/context/BreadcrumbContext';
import { useToast } from '@renderer/components/ui/Toast';
import { chaptersClient, projectsClient } from '@renderer/api';

function resolveFileDisplayName(filePath: string, chapterNamesById: Map<string, string>): string {
  if (filePath === 'README.md') return 'Project Overview';
  const chapterId = filePath.replace(/\.json$/, '');
  return chapterNamesById.get(chapterId) ?? filePath;
}

export default function CommitDiff(): React.JSX.Element {
  const { projectId, hash } = useParams<{
    projectId: string;
    hash: string;
  }>();
  const { currentBranch, project } = useProject();
  const { setBreadcrumbs } = useBreadcrumb();
  const { toast } = useToast();

  const [diffData, setDiffData] = useState<CommitDiffResponseObject | null>(null);
  const [chapterNamesById, setChapterNamesById] = useState<Map<string, string>>(new Map());
  const [expandedFile, setExpandedFile] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setBreadcrumbs([
      { label: 'Dashboard', path: '/dashboard' },
      { label: project?.name || 'Project', path: `/project/${projectId}` },
      { label: diffData?.message || 'Stream Diff' }
    ]);
  }, [project?.name, projectId, diffData?.message, setBreadcrumbs]);

  useEffect(() => {
    const fetchDiff = async (): Promise<void> => {
      if (!projectId || !hash) {
        toast.error('Missing required parameters');
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const [diffResult, chapterList] = await Promise.all([
          projectsClient.getCommitDiff(projectId, hash),
          chaptersClient
            .list(projectId, currentBranch || undefined)
            .catch((): ChapterObject[] => [])
        ]);

        setDiffData(diffResult);
        setExpandedFile(diffResult.files[0]?.filePath ?? null);
        setChapterNamesById(new Map(chapterList.map((ch) => [ch.id, ch.name])));
      } catch (error) {
        console.error('Failed to fetch stream diff:', error);
        toast.error(error instanceof Error ? error.message : 'Failed to load stream diff');
      } finally {
        setLoading(false);
      }
    };

    void fetchDiff();
  }, [projectId, hash, currentBranch, toast]);

  const formattedDate = diffData?.date ? new Date(diffData.date).toLocaleString() : null;

  return (
    <Page>
      <div className="mb-8">
        <BackLink fallbackPath={`/project/${projectId}`} />
      </div>

      <div className="mb-10">
        <Typography variant="h2" className="text-foreground">
          {diffData?.message || 'Stream Diff'}
        </Typography>
        <Typography variant="small" className="text-foreground/50 mt-2">
          {formattedDate && formattedDate !== 'Invalid Date'
            ? formattedDate
            : hash
              ? `Stream ${hash.slice(0, 8)}`
              : 'Stream details'}
        </Typography>
      </div>

      {loading && (
        <div className="py-12 text-center text-muted-foreground">Loading stream diff...</div>
      )}

      {!loading && !diffData && (
        <div className="py-12 text-center text-muted-foreground">No changes available.</div>
      )}

      {!loading && diffData && (
        <div className="space-y-4 pb-12">
          {diffData.files.length === 0 ? (
            <div className="py-4">
              <DiffRenderer rawDiff={diffData.diff} />
            </div>
          ) : (
            <>
              <Typography variant="muted">
                {diffData.files.length} {diffData.files.length === 1 ? 'file' : 'files'} changed
              </Typography>

              <DiffAccordion
                items={diffData.files.map((file) => ({
                  id: file.filePath,
                  title: resolveFileDisplayName(file.filePath, chapterNamesById),
                  status: file.status,
                  diff: file
                }))}
                expandedId={expandedFile}
                onToggle={(id) => setExpandedFile((prev) => (prev === id ? null : id))}
                contentClassName="px-5 pb-6 pt-2"
              />
            </>
          )}
        </div>
      )}
    </Page>
  );
}
