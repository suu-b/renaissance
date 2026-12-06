import { useEffect, useState } from 'react';
import {
  FiArrowRight,
  FiCheckCircle,
  FiGitBranch,
  FiLoader,
  FiXCircle
} from 'react-icons/fi';
import Wizard, { type WizardStep } from '../ui/Wizard';
import Typography from '../ui/Typography';
import Input from '../ui/Input';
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
    Array<{ filePath: string; chapterId: string; chapterName: string }>
  >([]);
  const [fileDiffs, setFileDiffs] = useState<Array<{ filePath: string; diff: string }>>([]);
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

  const renderDiffLine = (line: string, index: number) => {
    if (line.startsWith('diff --git')) {
      return (
        <div key={index} className="text-blue-600 font-semibold py-0.5">
          {line}
        </div>
      );
    }
    if (line.startsWith('index ')) {
      return (
        <div key={index} className="text-gray-500 py-0.5">
          {line}
        </div>
      );
    }
    if (line.startsWith('---') || line.startsWith('+++')) {
      return (
        <div key={index} className="text-gray-600 py-0.5">
          {line}
        </div>
      );
    }
    if (line.startsWith('@@')) {
      return (
        <div key={index} className="text-purple-600 font-semibold py-0.5">
          {line}
        </div>
      );
    }
    if (line.startsWith('+')) {
      return (
        <div key={index} className="text-green-600 bg-green-50 py-0.5 px-1">
          {line}
        </div>
      );
    }
    if (line.startsWith('-')) {
      return (
        <div key={index} className="text-red-600 bg-red-50 py-0.5 px-1">
          {line}
        </div>
      );
    }
    return (
      <div key={index} className="py-0.5">
        {line}
      </div>
    );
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

          const files = (result.changedFiles || []).map((filePath: string) => {
            const chapterId = filePath.replace(/\.json$/, '');
            const matchedChapter = chapters.find((ch) => ch.id === chapterId);
            return {
              filePath,
              chapterId,
              chapterName: matchedChapter?.name ?? filePath
            };
          });
          setChangedFiles(files);
          setFileDiffs(result.diffs || []);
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
        <div className="flex flex-col items-center py-4">
          <div className="flex items-center gap-4 mb-6">
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-foreground/10 border border-foreground/30 flex items-center justify-center mb-2">
                <FiGitBranch className="text-foreground text-xl" />
              </div>
              <Typography variant="small" className="text-muted-foreground">
                {branchName}
              </Typography>
            </div>

            <FiArrowRight className="text-foreground text-2xl" />

            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-primary/20 border border-primary flex items-center justify-center mb-2">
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
        <div>
          <div className="mb-4 space-y-4">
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

              <Typography variant="small" className="text-muted-foreground">
                Leave empty to use default message
              </Typography>
            </div>

            <Typography variant="muted">
              Found {changedFiles.length} {changedFiles.length === 1 ? 'file' : 'files'} with
              changes:
            </Typography>
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto mb-4">
            {changedFiles.map((file) => (
              <div
                key={file.chapterId}
                className="border border-foreground/20 rounded-lg overflow-hidden bg-background"
              >
                <button
                  type="button"
                  onClick={() =>
                    setSelectedChapter(selectedChapter === file.chapterId ? null : file.chapterId)
                  }
                  className={`w-full p-4 flex items-center justify-between transition-colors text-left ${
                    selectedChapter === file.chapterId
                      ? 'bg-foreground/10'
                      : 'hover:bg-foreground/5'
                  }`}
                >
                  <div className="flex flex-col">
                    <Typography variant="p" className="font-medium">
                      {file.chapterName}
                    </Typography>
                    <Typography variant="small" className="text-muted-foreground">
                      Modified in branch
                    </Typography>
                  </div>

                  <div
                    className={`w-2 h-2 rounded-full transition-transform ${
                      selectedChapter === file.chapterId
                        ? 'rotate-90 bg-foreground'
                        : 'bg-foreground/30'
                    }`}
                  />
                </button>

                {selectedChapter === file.chapterId && (
                  <div className="border-t border-foreground/20 bg-foreground/[0.02] p-4">
                    {(() => {
                      const diff = fileDiffs.find((d) => d.filePath === file.filePath)?.diff;

                      if (!diff) {
                        return (
                          <div className="text-sm text-muted-foreground">No diff available</div>
                        );
                      }

                      return (
                        <div className="font-mono text-sm bg-background/50 p-3 rounded border border-foreground/10 overflow-x-auto">
                          {diff.split('\n').map(renderDiffLine)}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            ))}
          </div>

          <Typography variant="small" className="text-foreground font-semibold">
            This action is not reversible
          </Typography>
          <Typography variant="muted">
            Please review all changes before continuing.
          </Typography>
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
