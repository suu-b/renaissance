import React, { useEffect, useState } from 'react';

import Page from '../components/layout/Page';
import Typography from '../components/ui/Typography';
import ProjectList from '../components/common/ProjectList';
import SearchBar from '../components/ui/SearchBar';
import TextHighlight from '../components/ui/TextHighlight';
import Modal from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useWorkspace } from '../context/WorkspaceContext';
import catpieJingling from '../assets/catpie_jiggling.png';

export default function Dashboard(): React.JSX.Element {
  const { toast } = useToast();
  const { user } = useAuth();
  const { contentSize } = usePreferences();
  const { projects, isLoadingProjects, projectsError, deleteProjects } = useWorkspace();
  const [searchTerm, setSearchTerm] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [projectsToDelete, setProjectsToDelete] = useState<string[]>([]);

  useEffect(() => {
    if (projectsError) {
      toast.error(projectsError);
    }
  }, [projectsError, toast]);

  const handleBulkDeleteProjects = async (projectIds: string[]): Promise<void> => {
    try {
      await deleteProjects(projectIds);
      toast.info(`Successfully deleted ${projectIds.length} projects`);
    } catch (error) {
      console.error('Failed to bulk delete projects:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete projects');
    }
  };

  const handleBulkDeleteProjectsWithConfirm = (projectIds: string[]): void => {
    if (projectIds.length === 0) return;
    setProjectsToDelete(projectIds);
    setShowDeleteConfirm(true);
  };

  const confirmBulkDelete = async (): Promise<void> => {
    setShowDeleteConfirm(false);
    await handleBulkDeleteProjects(projectsToDelete);
    setProjectsToDelete([]);
  };

  const cancelBulkDelete = (): void => {
    setShowDeleteConfirm(false);
    setProjectsToDelete([]);
  };

  return (
    <Page variant={contentSize}>
      <div className="mb-2">
        <img
          src={catpieJingling}
          alt="Catpie Jingling"
          className="w-48 h-auto object-contain select-none"
        />
      </div>

      <div className="flex items-baseline justify-between">
        <Typography variant="h1">
          Welcome{' '}
          <TextHighlight color="bg-primary" intensity={60}>
            {user?.name || 'Guest'}!
          </TextHighlight>
        </Typography>
      </div>

      <SearchBar
        placeholder="Search projects..."
        size="md"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="my-5"
      />

      {isLoadingProjects ? (
        <div className="my-5 flex items-center justify-center py-8">
          <Typography variant="muted" className="text-muted-foreground text-sm">
            Loading projects...
          </Typography>
        </div>
      ) : (
        <ProjectList
          itemsPerPage={3}
          size="sm"
          className="my-5"
          projects={projects}
          searchTerm={searchTerm}
          onBulkDelete={handleBulkDeleteProjectsWithConfirm}
        />
      )}

      <Modal
        isOpen={showDeleteConfirm}
        title="Delete Projects"
        content={`Are you sure you want to delete ${projectsToDelete.length} project${projectsToDelete.length > 1 ? 's' : ''}? This action cannot be undone.`}
        onConfirm={confirmBulkDelete}
        onCancel={cancelBulkDelete}
      />
    </Page>
  );
}
