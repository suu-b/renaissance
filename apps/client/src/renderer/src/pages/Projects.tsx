import React, { useEffect, useState } from 'react';
import Page from '../components/layout/Page';
import ProjectList from '../components/common/ProjectList';
import Typography from '../components/ui/Typography';
import Modal from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import { usePreferences } from '../context/PreferencesContext';

import type { ProjectObject } from '@renaissance/shared';
import { projectsClient } from '../api';

export default function Projects(): React.JSX.Element {
  const { toast } = useToast();
  const { contentSize } = usePreferences();
  const [projects, setProjects] = useState<ProjectObject[]>([]);
  const [totalProjects, setTotalProjects] = useState(0);
  const [loading, setLoading] = useState(true);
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
        toast.error(error instanceof Error ? error.message : 'Failed to fetch projects');
        setProjects([]);
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, [toast]);

  const handleDeleteProject = async (projectId: string) => {
    try {
      await projectsClient.delete(projectId);

      // Remove the deleted project from the list
      setProjects((prevProjects) => prevProjects.filter((p) => p.id !== projectId));
      setTotalProjects((prev) => prev - 1);
      toast.info('Project deleted successfully');
    } catch (error) {
      console.error('Failed to delete project:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete project');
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
      toast.info(`Successfully deleted ${projectIds.length} projects`);
    } catch (error) {
      console.error('Failed to bulk delete projects:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete projects');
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
    <Page variant={contentSize}>
      <div className="flex flex-col gap-4">
        <div className="mb-6">
          <Typography variant="h1" className="mb-2">
            Projects
          </Typography>

          <Typography variant="muted">All projects in the workspace</Typography>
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
