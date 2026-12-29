import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCalendar, FiClock, FiGitBranch, FiInfo, FiPlus, FiUser } from 'react-icons/fi';
import { LuHistory } from 'react-icons/lu';

import Page from '../components/layout/Page';
import Typography from '../components/ui/Typography';
import ChapterList from '../components/common/ChapterList';
import SearchBar from '../components/ui/SearchBar';
import BackLink from '../components/ui/BackLink';
import Stream from '../components/common/Stream';
import ToolKit from '../components/common/ToolKit';
import MergeTool from '../components/ui/MergeTool';
import MergeWizard from '../components/common/MergeWizard';
import CreateChapterWizard from '../components/common/CreateChapterWizard';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import { useToast } from '../components/ui/Toast';
import SearchableDropdown from '../components/ui/SearchableDropdown';

import { useProject } from '../context/ProjectContext';
import { useBreadcrumb } from '../context/BreadcrumbContext';
import { useWorkspace } from '../context/WorkspaceContext';

import { BRANCH_NAME_ERROR_MESSAGE, isValidBranchName } from '@renaissance/shared';
import { projectsClient } from '../api';
import { DISPLAY_LIMITS, truncateText } from '../utils/truncate';

export default function Project() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { refreshProjects } = useWorkspace();
  const {
    project,
    chapters,
    history,
    branches,
    currentBranch,
    fetchProject,
    fetchBranches,
    deleteProject,
    bulkDeleteChapters,
    refreshProject,
    refreshChapters,
    refreshHistory,
    createBranch,
    switchBranch
  } = useProject();
  const { setBreadcrumbs } = useBreadcrumb();

  const [searchTerm, setSearchTerm] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [projectsToDelete, setProjectsToDelete] = useState<string[]>([]);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [updating, setUpdating] = useState(false);
  const [showNewBranchModal, setShowNewBranchModal] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [showMergeWizard, setShowMergeWizard] = useState(false);
  const [showCreateChapterWizard, setShowCreateChapterWizard] = useState(false);
  const [showInfoPopover, setShowInfoPopover] = useState(false);
  const [showHistoryPopover, setShowHistoryPopover] = useState(false);

  // Ensure the default branch is always in the dropdown options.
  // If it is missing from the server response (e.g. still loading), we do not
  // inject a fake entry — we simply use the raw branches list.
  const allBranches = useMemo(() => {
    if (!project?.defaultBranch) return branches;
    const hasDefault = branches.some((b) => b.id === project.defaultBranch);
    if (hasDefault) return branches;
    // The default branch is not yet in the list — omit it rather than
    // injecting a stub without a branchName; the list will correct itself
    // once fetchBranches completes.
    return branches;
  }, [branches, project?.defaultBranch]);

  useEffect(() => {
    console.log('Fetching latest project...');
    fetchProject();
  }, [fetchProject]);

  useEffect(() => {
    if (project) {
      console.log('Fetching branches...');
      fetchBranches();
    }
  }, [project, fetchBranches]);

  useEffect(() => {
    if (project) {
      setBreadcrumbs([
        { label: 'Dashboard', path: '/dashboard' },
        { label: project.name || 'Project' }
      ]);
    }
  }, [project, setBreadcrumbs]);

  const handleDelete = async () => {
    if (!project?.id) return;
    try {
      await deleteProject(project.id);
      toast.info('Project deleted successfully');
      navigate('/dashboard');
    } catch (error) {
      console.error('Failed to delete project:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete project');
    }
  };

  const handleBulkDeleteChapters = async (chapterIds: string[]) => {
    try {
      await bulkDeleteChapters(chapterIds);
      toast.info(`Successfully deleted ${chapterIds.length} chapters`);
    } catch (error) {
      console.error('Failed to bulk delete chapters:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete chapters');
    }
  };

  const handleBulkDeleteChaptersWithConfirm = (chapterIds: string[]) => {
    if (chapterIds.length === 0) return;

    setProjectsToDelete(chapterIds);
    setShowDeleteConfirm(true);
  };

  const confirmBulkDelete = async () => {
    setShowDeleteConfirm(false);

    await handleBulkDeleteChapters(projectsToDelete);

    setProjectsToDelete([]);
  };

  const cancelBulkDelete = () => {
    setShowDeleteConfirm(false);
    setProjectsToDelete([]);
  };

  const handleEdit = () => {
    if (!project) return;
    setEditName(project.name);
    setEditDescription(project.description);
    setShowEditModal(true);
  };

  const handleUpdateProject = async () => {
    if (!project?.id) return;

    const trimmedName = editName.trim();
    const trimmedDescription = editDescription.trim();

    if (trimmedName.length < 2) {
      toast.alert('Project name must be at least 2 characters');
      return;
    }

    if (trimmedDescription.length < 10) {
      toast.alert('Description must be at least 10 characters');
      return;
    }

    setUpdating(true);

    try {
      await projectsClient.update(project.id, {
        name: trimmedName,
        description: trimmedDescription
      });

      setShowEditModal(false);
      toast.info('Project updated successfully');
      await refreshProject();
      void refreshProjects().catch((err) => {
        console.error('Failed to refresh workspace projects:', err);
      });
    } catch (error) {
      console.error('Failed to update project:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to update project');
    } finally {
      setUpdating(false);
    }
  };

  const cancelEdit = () => {
    setShowEditModal(false);
    setEditName('');
    setEditDescription('');
  };

  const handleCreateBranch = async () => {
    const trimmedName = newBranchName.trim();
    if (!trimmedName) {
      toast.alert('Branch name cannot be empty');
      return;
    }
    if (!isValidBranchName(trimmedName)) {
      toast.alert(BRANCH_NAME_ERROR_MESSAGE);
      return;
    }

    setCreatingBranch(true);

    try {
      await createBranch(trimmedName);
      setShowNewBranchModal(false);
      setNewBranchName('');
      toast.info('Branch created successfully');
    } catch (error) {
      console.error('Failed to create branch:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to create branch');
    } finally {
      setCreatingBranch(false);
    }
  };

  const handleBranchSelect = async (branchName: string) => {
    const selectedBranch = allBranches.find((branch) => branch.name === branchName);
    if (!selectedBranch || selectedBranch.id === currentBranch) return;

    try {
      await switchBranch(selectedBranch.id);
    } catch (error) {
      console.error('Failed to switch branch:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to switch branch');
    }
  };

  const cancelNewBranch = () => {
    setShowNewBranchModal(false);
    setNewBranchName('');
  };

  return (
    <Page className="flex flex-col gap-6">
      <div className="w-full">
        <div className="mb-4 flex justify-between items-center">
          <div>
            <BackLink fallbackPath="/dashboard" />
          </div>
          {/* <Contributions
            contributors={
              project?.contributors?.map((c, index) => ({
                id: parseInt(c.id.replace(/-/g, '').substring(0, 8), 16) || index,
                name: c.displayName,
                avatar: c.avatarUrl
              })) || []
            }
          /> */}
        </div>

        <div className="mb-6">
          <div className="flex justify-between items-start gap-4">
            {(() => {
              const nameText = project?.name || '';
              const displayName = truncateText(nameText, DISPLAY_LIMITS.projectName);
              return (
                <Typography
                  variant="h1"
                  className="min-w-0 break-words"
                  title={displayName.truncated ? nameText : undefined}
                >
                  {displayName.value}
                </Typography>
              );
            })()}

            <div className="flex items-center gap-1.5 shrink-0 mt-1">
              <div
                className="relative"
                onMouseEnter={() => setShowInfoPopover(true)}
                onMouseLeave={() => setShowInfoPopover(false)}
              >
                <button
                  type="button"
                  onClick={() => setShowInfoPopover((prev) => !prev)}
                  aria-expanded={showInfoPopover}
                  aria-label="Project details"
                  title="Project details"
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors cursor-pointer ${showInfoPopover
                    ? 'bg-foreground/10 text-foreground'
                    : 'text-foreground/40 hover:bg-foreground/8 hover:text-foreground'
                    }`}
                >
                  <FiInfo className="w-3.5 h-3.5" />
                </button>

                {showInfoPopover && (
                  <div className="absolute right-0 top-full pt-1.5 z-50">
                    <div
                      role="dialog"
                      aria-label="Project details"
                      className="w-72 rounded-md border border-foreground/15 bg-background p-4 shadow-md"
                    >
                      <div className="mb-3">
                        <Typography variant="h4" className="font-semibold text-foreground">
                          Project details
                        </Typography>
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2 text-foreground/60">
                          <FiUser className="text-sm shrink-0" />
                          <Typography variant="small" className="truncate">
                            Owner{' '}
                            <span className="font-medium text-foreground/90">
                              {project?.user.displayName || 'Unknown'}
                            </span>
                          </Typography>
                        </div>

                        <div className="flex items-center gap-2 text-foreground/60">
                          <FiCalendar className="text-sm shrink-0" />
                          <Typography variant="small">
                            Created{' '}
                            <span className="font-medium text-foreground/90">
                              {project?.createdAt
                                ? new Date(project.createdAt).toLocaleDateString()
                                : 'Unknown'}
                            </span>
                          </Typography>
                        </div>

                        <div className="flex items-center gap-2 text-foreground/60">
                          <FiClock className="text-sm shrink-0" />
                          <Typography variant="small">
                            Updated{' '}
                            <span className="font-medium text-foreground/90">
                              {project?.updatedAt
                                ? new Date(project.updatedAt).toLocaleDateString()
                                : 'Unknown'}
                            </span>
                          </Typography>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div
                className="relative"
                onMouseEnter={() => setShowHistoryPopover(true)}
                onMouseLeave={() => setShowHistoryPopover(false)}
              >
                <button
                  type="button"
                  onClick={() => setShowHistoryPopover((prev) => !prev)}
                  aria-expanded={showHistoryPopover}
                  aria-label="Stream"
                  title="Stream"
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors cursor-pointer ${showHistoryPopover
                    ? 'bg-foreground/10 text-foreground'
                    : 'text-foreground/40 hover:bg-foreground/8 hover:text-foreground'
                    }`}
                >
                  <LuHistory className="w-3.5 h-3.5" />
                </button>

                {showHistoryPopover && (
                  <div className="absolute right-0 top-full pt-1.5 z-50">
                    <div className="w-80 max-w-[calc(100vw-3rem)] rounded-md border border-foreground/15 bg-background p-3 shadow-md">
                      <Stream history={history} projectId={project?.id} className="pt-0" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {(() => {
            const descriptionText = project?.description || 'No description available.';
            const displayDescription = truncateText(
              descriptionText,
              DISPLAY_LIMITS.projectDescription
            );
            return (
              <Typography
                variant="p"
                className="mt-2 break-words"
                title={displayDescription.truncated ? descriptionText : undefined}
              >
                {displayDescription.value}
              </Typography>
            );
          })()}
        </div>

        <div className="mb-4 space-y-3">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <div className="flex gap-2 items-center min-w-0">
              <SearchableDropdown
                options={allBranches.map((branch) => branch.name)}
                value={allBranches.find((branch) => branch.id === currentBranch)?.name}
                defaultIndex={allBranches.findIndex((branch) => branch.id === currentBranch)}
                onSelect={handleBranchSelect}
                variant="default"
                className="w-36 shrink-0"
                inputClassName="w-full h-8 py-1 pl-3 text-xs rounded truncate"
              />
              <button
                type="button"
                onClick={() => setShowNewBranchModal(true)}
                title="Create a new branch"
                className="inline-flex h-8 shrink-0 whitespace-nowrap items-center gap-1.5 rounded border border-foreground/20 bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-foreground/5 cursor-pointer"
              >
                <FiGitBranch className="w-3.5 h-3.5" />
                New branch
              </button>
              <MergeTool
                size="sm"
                onClick={() => setShowMergeWizard(true)}
                disabled={currentBranch === project?.defaultBranch}
              />
              <ToolKit
                size="sm"
                confirm={true}
                confirmTitle="Delete Project"
                confirmContent="Are you sure you want to delete this project? This action cannot be undone."
                onDelete={handleDelete}
                onEdit={handleEdit}
                showNew={false}
              />
            </div>

            <Button
              variant="primary"
              size="md"
              onClick={() => setShowCreateChapterWizard(true)}
              className="shrink-0 whitespace-nowrap"
            >
              <FiPlus /> New Chapter
            </Button>
          </div>

          <SearchBar
            placeholder="Search chapters..."
            size="md"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full"
          />
        </div>

        <ChapterList
          size="md"
          itemsPerPage={8}
          projectId={project?.id}
          chapters={chapters}
          searchTerm={searchTerm}
          onBulkDelete={handleBulkDeleteChaptersWithConfirm}
        />
      </div>

      <Modal
        isOpen={showDeleteConfirm}
        title="Delete Chapters"
        content={`Are you sure you want to delete ${projectsToDelete.length} chapter${projectsToDelete.length > 1 ? 's' : ''}? This action cannot be undone.`}
        onConfirm={confirmBulkDelete}
        onCancel={cancelBulkDelete}
      />

      <Modal
        isOpen={showNewBranchModal}
        title="Create New Branch"
        content=""
        onConfirm={handleCreateBranch}
        onCancel={cancelNewBranch}
      >
        <div className="w-full space-y-6">
          <div className="space-y-2">
            <label htmlFor="new-branch-name" className="block text-sm font-medium text-foreground">
              Branch Name
            </label>

            <Input
              id="new-branch-name"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              placeholder="e.g. draft-chapter-2"
              className="w-full"
            />
          </div>

          {creatingBranch && (
            <div className="rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
              Creating branch...
            </div>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={showEditModal}
        title="Edit Project"
        content=""
        onConfirm={handleUpdateProject}
        onCancel={cancelEdit}
      >
        <div className="w-full space-y-6">
          <div className="space-y-2">
            <label
              htmlFor="edit-project-name"
              className="block text-sm font-medium text-foreground"
            >
              Project Name
            </label>

            <Input
              id="edit-project-name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Enter project name"
              className="w-full"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="edit-project-description"
              className="block text-sm font-medium text-foreground"
            >
              Description
            </label>

            <Textarea
              id="edit-project-description"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              placeholder="Enter project description"
              rows={4}
              className="w-full resize-none"
            />
          </div>

          {updating && (
            <div className="rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
              Updating project...
            </div>
          )}
        </div>
      </Modal>

      <MergeWizard
        isOpen={showMergeWizard}
        projectId={project?.id || undefined}
        branchName={
          allBranches.find((branch) => branch.id === currentBranch)?.name || 'feature-branch'
        }
        mainBranchName={
          allBranches.find((branch) => branch.id === project?.defaultBranch)?.name ?? undefined
        }
        onClose={() => setShowMergeWizard(false)}
        onMerged={async () => {
          await Promise.all([refreshChapters(), refreshHistory()]);
        }}
      />

      <CreateChapterWizard
        isOpen={showCreateChapterWizard}
        projectId={project?.id}
        branchId={currentBranch}
        branchName={allBranches.find((branch) => branch.id === currentBranch)?.name}
        onClose={() => setShowCreateChapterWizard(false)}
        onCreated={async () => {
          await Promise.all([refreshChapters(), refreshHistory()]);
        }}
      />
    </Page>
  );
}
