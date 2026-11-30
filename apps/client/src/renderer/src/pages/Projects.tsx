import React, { useEffect, useState } from 'react';
import Page from '../components/layout/Page';
import ProjectList from '../components/common/ProjectList';
import Typography from '../components/ui/Typography';
import Modal from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';

import type { ProjectObject } from '@renaissance/shared';
import { projectsClient } from '../api';

export default function Projects(): React.JSX.Element {
  const { showToast } = useToast();
  const [projects, setProjects] = useState<ProjectObject[]>([]);
  const [totalProjects, setTotalProjects] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [projectsToDelete, setProjectsToDelete] = useState<string[]>([]);

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const data = await projectsClient.list();
        setProjects(data.projects);
        setTotalProjects(data.total);
      } catch (error) {
        console.error('Failed to fetch projects:', error);
        setError(error instanceof Error ? error.message : 'Failed to fetch projects');
        setProjects([]);
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, []);

  const handleDeleteProject = async (projectId: string) => {
    try {
      await projectsClient.delete(projectId);

      // Remove the deleted project from the list
      setProjects((prevProjects) => prevProjects.filter((p) => p.id !== projectId));
      setTotalProjects((prev) => prev - 1);
      showToast('Project deleted successfully', 'info');
    } catch (error) {
      console.error('Failed to delete project:', error);
      setError(error instanceof Error ? error.message : 'Failed to delete project');
      showToast('Failed to delete project', 'alert');
    }
  };

  const handleBulkDeleteProjects = async (projectIds: string[]) => {
    try {
      // Delete projects one by one
      for (const projectId of projectIds) {
        await projectsClient.delete(projectId);
      }

      // Remove the deleted projects from the list
      setProjects((prevProjects) => prevProjects.filter((p) => !projectIds.includes(p.id)));
      setTotalProjects((prev) => prev - projectIds.length);
      showToast(`Successfully deleted ${projectIds.length} projects`, 'info');
    } catch (error) {
      console.error('Failed to bulk delete projects:', error);
      setError(error instanceof Error ? error.message : 'Failed to delete projects');
      showToast('Failed to delete projects', 'alert');
    }
  };

  const handleBulkDeleteProjectsWithConfirm = (projectIds: string[]) => {
    if (projectIds.length === 0) return;
    setProjectsToDelete(projectIds);
    setShowDeleteConfirm(true);
  };

  const confirmBulkDelete = async () => {
    setShowDeleteConfirm(false);
    await handleBulkDeleteProjects(projectsToDelete);
    setProjectsToDelete([]);
  };

  const cancelBulkDelete = () => {
    setShowDeleteConfirm(false);
    setProjectsToDelete([]);
  };

  return (
    <Page variant="default">
      <div className="flex flex-col gap-4">
        <div className="mb-6">
          <Typography variant="h1" className="mb-2">
            Projects
          </Typography>

          <Typography variant="muted">All projects in the workspace</Typography>

          {error && <div className="mt-2 text-sm text-red-600">{error}</div>}
        </div>

        <div className="flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Typography variant="muted" className="text-muted-foreground text-sm">
                Loading projects...
              </Typography>
            </div>
          ) : (
            <>
              <ProjectList
                size="md"
                itemsPerPage={10}
                projects={projects}
                onDelete={handleDeleteProject}
                onBulkDelete={handleBulkDeleteProjectsWithConfirm}
              />

              <div className="mt-4 text-sm text-muted-foreground">
                Showing {projects.length} of {totalProjects} projects
              </div>
            </>
          )}
        </div>
      </div>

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
