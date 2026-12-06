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
      title: 'Confirm branch merge',
      description: `Compare ${branchName} against ${targetBranchName} before merging.`,
      size: 'lg',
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
          <div className="flex items-center gap-6 mb-8">
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-foreground/[0.06] flex items-center justify-center mb-2.5">
                <FiGitBranch className="text-foreground text-xl" />
              </div>
              <Typography variant="small" className="text-muted-foreground">
                {branchName}
              </Typography>
            </div>

            <FiArrowRight className="text-foreground/60 text-2xl" />

            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mb-2.5">
                <FiGitBranch className="text-foreground text-xl" />
              </div>
              <Typography variant="small" className="text-muted-foreground">
                {targetBranchName}
              </Typography>
            </div>
          </div>

          <Typography variant="p" className="text-center mb-2">
            Merge changes from <span className="font-semibold text-foreground">{branchName}</span>{' '}
            into {targetBranchName} branch
          </Typography>

          <Typography variant="muted" className="text-center">
            This action will merge all changes from the branch into {targetBranchName}.
          </Typography>
        </div>
      )
    },
    {
      id: 'review',
      title: 'Review changes',
      description: 'Inspect modified files and optionally provide a merge commit message.',
      size: 'xl',
      nextLabel: 'Merge Changes',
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
        <div className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="merge-message" className="block text-sm font-medium text-foreground">
                Merge Message (optional)
              </label>

              <Input
                id="merge-message"
                value={mergeMessage}
                onChange={(e) => setMergeMessage(e.target.value)}
                placeholder={`Default: merge ${targetBranchName} ${branchName}`}
                className="w-full"
              />

              <Typography variant="small" className="text-foreground/50">
                Leave empty to use default message
              </Typography>
            </div>

            <Typography variant="muted">
              {changedFiles.length} {changedFiles.length === 1 ? 'chapter' : 'chapters'} changed
            </Typography>
          </div>

          <DiffAccordion
            items={changedFiles.map((file) => ({
              id: file.chapterId,
              title: file.chapterName,
              status: file.status ?? 'modified',
              diff: fileDiffs.find((d) => d.filePath === file.filePath)
            }))}
            expandedId={selectedChapter}
            onToggle={(id) => setSelectedChapter((prev) => (prev === id ? null : id))}
            listClassName="max-h-96 overflow-y-auto pr-1"
            contentClassName="px-5 pb-5 pt-2 max-h-72 overflow-y-auto"
            missingDiffMessage="No diff available"
          />

          <div className="pt-1">
            <Typography variant="small" className="text-foreground/75 font-medium">
              This action cannot be undone once merged.
            </Typography>
          </div>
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
        <div className="flex flex-col items-center py-8">
          <FiLoader className="text-4xl text-foreground animate-spin mb-4" />
          <Typography variant="h3" className="mb-2">
            Merging Changes
          </Typography>
          <Typography variant="muted">Please wait while we merge the changes...</Typography>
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
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mb-4">
            <FiCheckCircle className="text-foreground text-3xl" />
          </div>
          <Typography variant="h3" className="mb-2">
            Merge Successful
          </Typography>
          <Typography variant="p" className="text-center mb-4">
            Changes from <span className="font-semibold">{branchName}</span> have been successfully
            merged into {targetBranchName}.
          </Typography>
          <Typography variant="muted" className="text-center">
            {changedFiles.length} {changedFiles.length === 1 ? 'file was' : 'files were'} updated in
            the process.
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
          <div className="w-16 h-16 rounded-full bg-foreground/10 flex items-center justify-center mb-4">
            <FiXCircle className="text-foreground text-3xl" />
          </div>
          <Typography variant="h3" className="mb-2">
            Merge Failed
          </Typography>
          <Typography variant="p" className="text-center mb-2">
            Failed to merge <span className="font-semibold">{branchName}</span> into{' '}
            {targetBranchName}.
          </Typography>
          {mergeError && (
            <Typography variant="muted" className="text-center mb-3 max-w-md">
              {mergeError}
            </Typography>
          )}
          <Typography variant="muted" className="text-center">
            Please try again or contact support if the issue persists.
          </Typography>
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
          <div className="w-16 h-16 rounded-full bg-foreground/10 flex items-center justify-center mb-4">
            <FiCheckCircle className="text-foreground text-3xl" />
          </div>
          <Typography variant="h3" className="mb-2">
            No Changes to Merge
          </Typography>
          <Typography variant="p" className="text-center mb-4">
            There are no changes in <span className="font-semibold">{branchName}</span> that need to
            be merged into {targetBranchName}.
          </Typography>
          <Typography variant="muted" className="text-center">
            The branches are already up to date with respect to the changes introduced by{' '}
            {branchName}.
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
