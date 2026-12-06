import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiPlus, FiUser } from 'react-icons/fi';

import Page from '../components/layout/Page';
import Typography from '../components/ui/Typography';
import ChapterList from '../components/common/ChapterList';
import SearchBar from '../components/ui/SearchBar';
import BackLink from '../components/ui/BackLink';
import Stream from '../components/common/Stream';
import ToolKit from '../components/common/ToolKit';
import NewTool from '../components/ui/NewTool';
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
import { usePreferences } from '../context/PreferencesContext';
import { useWorkspace } from '../context/WorkspaceContext';

import { projectsClient } from '../api';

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
  const { contentSize } = usePreferences();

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
        { label: project.name || 'Project Details' }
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

    setUpdating(true);

    try {
      await projectsClient.update(project.id, {
        name: editName,
        description: editDescription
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
    if (!newBranchName.trim()) {
      toast.alert('Branch name cannot be empty');
      return;
    }

    setCreatingBranch(true);

    try {
      await createBranch(newBranchName.trim());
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
    <Page
      variant={contentSize}
      className={contentSize === 'wide' ? 'flex gap-6 items-start' : 'flex flex-col gap-6'}
    >
      <div className={contentSize === 'wide' ? 'flex-1 min-w-0' : 'w-full'}>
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
          <div className="flex justify-between items-center gap-4">
            <Typography variant="h1">{project?.name}</Typography>

            <div className="flex gap-3 justify-center items-center shrink-0">
              <SearchableDropdown
                options={allBranches.map((branch) => branch.name)}
                value={allBranches.find((branch) => branch.id === currentBranch)?.name}
                defaultIndex={allBranches.findIndex((branch) => branch.id === currentBranch)}
                onSelect={handleBranchSelect}
                variant="default"
              />
              <NewTool size="sm" onClick={() => setShowNewBranchModal(true)} />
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
          </div>

          <Typography variant="p" className='mt-2'>
            {project?.description || 'No description available.'}
          </Typography>

          <div className="mt-4 pt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-foreground/10 flex items-center justify-center shrink-0">
                <FiUser className="text-foreground/60 text-xs" />
              </div>
              <Typography variant="small" className="text-foreground/60">
                Owner{' '}
                <span className="font-semibold text-foreground/85">
                  {project?.user.displayName || 'Unknown'}
                </span>
              </Typography>
            </div>

            <Typography variant="small" className="text-foreground/60">
              Created{' '}
              <span className="font-semibold text-foreground/85">
                {project?.createdAt ? new Date(project.createdAt).toLocaleDateString() : 'Unknown'}
              </span>
            </Typography>

            <Typography variant="small" className="text-foreground/60">
              Last updated{' '}
              <span className="font-semibold text-foreground/85">
                {project?.updatedAt ? new Date(project.updatedAt).toLocaleDateString() : 'Unknown'}
              </span>
            </Typography>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-4">
          <SearchBar
            placeholder="Search chapters..."
            size="md"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1"
          />

          <Button
            variant="primary"
            size="md"
            onClick={() => setShowCreateChapterWizard(true)}
          >
            <FiPlus /> New Chapter
          </Button>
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

      <div
        className={
          contentSize === 'wide' ? 'w-[30%] min-w-[240px] max-w-sm shrink-0' : 'w-full'
        }
      >
        <Stream history={history} projectId={project?.id} className="mb-4" />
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
              placeholder="Enter branch name"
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
