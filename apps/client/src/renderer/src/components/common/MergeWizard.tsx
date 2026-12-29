import { useEffect, useState } from 'react';
import { FiArrowRight, FiCheckCircle, FiGitBranch, FiLoader, FiXCircle } from 'react-icons/fi';
import type { FileDiffObject } from '@renaissance/shared';
import Wizard, { type WizardStep } from '../ui/Wizard';
import Typography from '../ui/Typography';
import Input from '../ui/Input';
import DiffAccordion from '../ui/DiffAccordion';
import { useToast } from '../ui/Toast';
import { useProject } from '../../context/ProjectContext';
import { branchesClient } from '../../api';
import { DISPLAY_LIMITS, truncateText } from '../../utils/truncate';

type MergeWizardProps = {
  isOpen: boolean;
  projectId?: string;
  branchName: string;
  mainBranchName?: string;
  onClose: () => void;
  onMerged?: () => void | Promise<void>;
};

export default function MergeWizard({
  isOpen,
  projectId,
  branchName,
  mainBranchName,
  onClose,
  onMerged
}: MergeWizardProps) {
  const { toast } = useToast();
  const { chapters } = useProject();

  const [activeStepId, setActiveStepId] = useState('confirm');
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [changedFiles, setChangedFiles] = useState<
    Array<{
      filePath: string;
      chapterId: string;
      chapterName: string;
      status?: FileDiffObject['status'];
    }>
  >([]);
  const [fileDiffs, setFileDiffs] = useState<FileDiffObject[]>([]);
  const [mergeError, setMergeError] = useState<string | null>(null);
  const [mergeMessage, setMergeMessage] = useState('');

  const targetBranchName = mainBranchName || 'main';
  const displayBranch = truncateText(branchName, DISPLAY_LIMITS.branchName);
  const displayTargetBranch = truncateText(targetBranchName, DISPLAY_LIMITS.branchName);

  useEffect(() => {
    if (!isOpen) {
      setActiveStepId('confirm');
      setSelectedChapter(null);
      setChangedFiles([]);
      setFileDiffs([]);
      setMergeError(null);
      setMergeMessage('');
    }
  }, [isOpen]);

  const handleClose = () => {
    setActiveStepId('confirm');
    setSelectedChapter(null);
    setChangedFiles([]);
    setFileDiffs([]);
    setMergeError(null);
    setMergeMessage('');
    onClose();
  };

  const steps: WizardStep[] = [
    {
      id: 'confirm',
      title: 'Confirm merge',
      description: `${displayBranch.value} → ${displayTargetBranch.value}`,
      size: 'md',
      nextLabel: 'Review Changes',
      onNext: async () => {
        if (!projectId || !branchName || !mainBranchName) {
          toast.error('Project or branch information is missing');
          return false;
        }

        try {
          const result = await branchesClient.diff({
            projectId,
            base: mainBranchName,
            target: branchName
          });

          const diffs = result.diffs || [];
          const files = (result.changedFiles || []).map((filePath: string) => {
            const chapterId = filePath.replace(/\.json$/, '');
            const matchedChapter = chapters.find((ch) => ch.id === chapterId);
            const matchedDiff = diffs.find((d) => d.filePath === filePath);
            const fallbackName = filePath === 'README.md' ? 'Project Overview' : filePath;
            return {
              filePath,
              chapterId,
              chapterName: matchedChapter?.name ?? fallbackName,
              status: matchedDiff?.status
            };
          });
          setChangedFiles(files);
          setFileDiffs(diffs);
          setSelectedChapter(files[0]?.chapterId ?? null);

          if (files.length === 0) {
            toast.info(`No changes to merge into ${targetBranchName}`);
            return 'no-changes';
          }
          return 'review';
        } catch (err) {
          console.error('Failed to fetch changed files:', err);
          toast.error(err instanceof Error ? err.message : 'Failed to fetch changed files');
          return false;
        }
      },
      content: (
        <div className="flex flex-col items-center py-6">
          <div className="flex items-center gap-6">
            <div className="flex flex-col items-center">
              <div className="w-14 h-14 rounded-full bg-foreground/[0.06] flex items-center justify-center mb-2">
                <FiGitBranch className="text-foreground text-lg" />
              </div>
              <Typography
                variant="small"
                className="text-muted-foreground"
                title={displayBranch.truncated ? branchName : undefined}
              >
                {displayBranch.value}
              </Typography>
            </div>

            <FiArrowRight className="text-foreground/50 text-xl" />

            <div className="flex flex-col items-center">
              <div className="w-14 h-14 rounded-full bg-primary/20 flex items-center justify-center mb-2">
                <FiGitBranch className="text-foreground text-lg" />
              </div>
              <Typography
                variant="small"
                className="text-muted-foreground"
                title={displayTargetBranch.truncated ? targetBranchName : undefined}
              >
                {displayTargetBranch.value}
              </Typography>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'review',
      title: 'Review changes',
      size: 'xl',
      nextLabel: 'Merge',
      onNext: async () => {
        if (!projectId || !branchName || !mainBranchName) {
          toast.error('Project or branch information is missing');
          return false;
        }

        setMergeError(null);
        setActiveStepId('merging');

        try {
          await branchesClient.merge({
            projectId,
            source: branchName,
            target: mainBranchName,
            message: mergeMessage || undefined
          });
          await onMerged?.();
          toast.info(`Merged ${branchName} into ${targetBranchName}`);
          return 'success';
        } catch (err) {
          console.error('Failed to merge branch:', err);
          const message = err instanceof Error ? err.message : 'Failed to merge branch';
          setMergeError(message);
          toast.error(message);
          return 'error';
        }
      },
      content: (
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="merge-message" className="block text-sm font-medium text-foreground">
              Message (optional)
            </label>

            <Input
              id="merge-message"
              value={mergeMessage}
              onChange={(e) => setMergeMessage(e.target.value)}
              placeholder={`merge ${targetBranchName} ${branchName}`}
              className="w-full"
            />
          </div>

          <Typography variant="muted">
            {changedFiles.length} {changedFiles.length === 1 ? 'chapter' : 'chapters'} changed
          </Typography>

          <DiffAccordion
            items={changedFiles.map((file) => ({
              id: file.chapterId,
              title: truncateText(file.chapterName, DISPLAY_LIMITS.chapterName).value,
              status: file.status ?? 'modified',
              diff: fileDiffs.find((d) => d.filePath === file.filePath)
            }))}
            expandedId={selectedChapter}
            onToggle={(id) => setSelectedChapter((prev) => (prev === id ? null : id))}
            listClassName="max-h-96 overflow-y-auto pr-1"
            contentClassName="px-5 pb-5 pt-2 max-h-72 overflow-y-auto"
            missingDiffMessage="No diff available"
          />
        </div>
      )
    },
    {
      id: 'merging',
      title: 'Merging changes',
      size: 'sm',
      isAuxiliary: true,
      hideStepHeader: true,
      hideCancel: true,
      hideBack: true,
      hideNext: true,
      content: (
        <div className="flex flex-col items-center py-6">
          <FiLoader className="text-3xl text-foreground animate-spin mb-3" />
          <Typography variant="muted">Merging...</Typography>
        </div>
      )
    },
    {
      id: 'success',
      title: 'Merge successful',
      size: 'md',
      isAuxiliary: true,
      hideStepHeader: true,
      hideCancel: true,
      hideBack: true,
      nextLabel: 'Close',
      onNext: () => {
        handleClose();
        return false;
      },
      content: (
        <div className="flex flex-col items-center py-6">
          <div className="w-14 h-14 rounded-full bg-primary/20 flex items-center justify-center mb-4">
            <FiCheckCircle className="text-foreground text-2xl" />
          </div>
          <Typography variant="h3" className="mb-1.5">
            Merged
          </Typography>
          <Typography
            variant="muted"
            className="text-center"
            title={
              displayBranch.truncated || displayTargetBranch.truncated
                ? `${branchName} → ${targetBranchName}`
                : undefined
            }
          >
            {displayBranch.value} → {displayTargetBranch.value} ({changedFiles.length}{' '}
            {changedFiles.length === 1 ? 'file' : 'files'})
          </Typography>
        </div>
      )
    },
    {
      id: 'error',
      title: 'Merge failed',
      size: 'md',
      isAuxiliary: true,
      hideStepHeader: true,
      hideCancel: true,
      hideBack: true,
      nextLabel: 'Close',
      onNext: () => {
        handleClose();
        return false;
      },
      content: (
        <div className="flex flex-col items-center py-6">
          <div className="w-14 h-14 rounded-full bg-foreground/10 flex items-center justify-center mb-4">
            <FiXCircle className="text-foreground text-2xl" />
          </div>
          <Typography variant="h3" className="mb-1.5">
            Merge failed
          </Typography>
          {mergeError && (
            <Typography variant="muted" className="text-center max-w-md">
              {mergeError}
            </Typography>
          )}
        </div>
      )
    },
    {
      id: 'no-changes',
      title: 'No changes to merge',
      size: 'md',
      isAuxiliary: true,
      hideStepHeader: true,
      hideCancel: true,
      hideBack: true,
      nextLabel: 'Close',
      onNext: () => {
        handleClose();
        return false;
      },
      content: (
        <div className="flex flex-col items-center py-6">
          <div className="w-14 h-14 rounded-full bg-foreground/10 flex items-center justify-center mb-4">
            <FiCheckCircle className="text-foreground text-2xl" />
          </div>
          <Typography variant="h3" className="mb-1.5">
            Up to date
          </Typography>
          <Typography
            variant="muted"
            className="text-center"
            title={
              displayBranch.truncated || displayTargetBranch.truncated
                ? `No changes from ${branchName} to merge into ${targetBranchName}.`
                : undefined
            }
          >
            No changes from {displayBranch.value} to merge into {displayTargetBranch.value}.
          </Typography>
        </div>
      )
    }
  ];

  return (
    <Wizard
      isOpen={isOpen}
      title="Merge Branch"
      steps={steps}
      activeStepId={activeStepId}
      onStepChange={setActiveStepId}
      onClose={handleClose}
    />
  );
}
