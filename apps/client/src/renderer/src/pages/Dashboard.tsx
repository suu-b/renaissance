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
import catpieJingling from '../assets/catpie_jiggling.png';

import type { ProjectObject } from '@renaissance/shared';
import { projectsClient } from '../api';

export default function Dashboard(): React.JSX.Element {
  const { showToast } = useToast();
  const { user } = useAuth();
  const { contentSize } = usePreferences();
  const [projects, setProjects] = useState<ProjectObject[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [projectsToDelete, setProjectsToDelete] = useState<string[]>([]);

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const data = await projectsClient.list();
        console.log('Data:', data);
        setProjects(data.projects);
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

  const handleBulkDeleteProjects = async (projectIds: string[]) => {
    try {
      for (const projectId of projectIds) {
        await projectsClient.delete(projectId);
      }
      setProjects((prevProjects) => prevProjects.filter((p) => !projectIds.includes(p.id)));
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

      {error && <div className="mb-4 text-sm text-red-600">{error}</div>}

      {loading ? (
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
