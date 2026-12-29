import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ProjectObject } from '@renaissance/shared';

import { projectsClient, workspacesClient } from '../api';
import { useAuth } from './AuthContext';
import { WorkspaceContextType, WorkspaceItem, WorkspaceProviderProps } from '../types/workspace';

const WorkspaceContext = createContext<WorkspaceContextType | null>(null);

export function WorkspaceProvider({ children }: WorkspaceProviderProps): React.JSX.Element {
  const { user } = useAuth();
  const [workspacePath, setWorkspacePath] = useState<string | null>(null);
  const [workspaces, setWorkspacesState] = useState<WorkspaceItem[]>([]);
  const [currentWorkspace, setCurrentWorkspaceState] = useState<WorkspaceItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectObject[]>([]);
  const [totalProjects, setTotalProjects] = useState<number>(0);
  const [isLoadingProjects, setIsLoadingProjects] = useState<boolean>(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);

  const projectsRequestIdRef = useRef(0);

  const setWorkspaces = useCallback((nextWorkspaces: WorkspaceItem[]) => {
    setWorkspacesState(nextWorkspaces);
  }, []);

  const setCurrentWorkspace = useCallback((workspace: WorkspaceItem | null) => {
    setCurrentWorkspaceState(workspace);
    if (workspace?.path !== undefined) {
      setWorkspacePath(workspace.path);
    }

    if (workspace) {
      setWorkspacesState((prev) => {
        const existingIndex = prev.findIndex((item) => item.id === workspace.id);
        if (existingIndex === -1) {
          return [workspace, ...prev];
        }
        return prev.map((item, idx) => (idx === existingIndex ? { ...item, ...workspace } : item));
      });
    }
  }, []);

  const selectWorkspace = useCallback((workspace: WorkspaceItem) => {
    setCurrentWorkspaceState(workspace);
    if (workspace.path !== undefined) {
      setWorkspacePath(workspace.path);
    } else {
      setWorkspacePath(null);
    }
  }, []);

  const refreshWorkspaces = useCallback(async (): Promise<WorkspaceItem[]> => {
    setIsLoading(true);
    setError(null);
    try {
      const fetched = await workspacesClient.list(user?.id);
      setWorkspacesState((prev) => {
        const prevPathById = new Map(prev.map((w) => [w.id, w.path]));
        return fetched.map((ws) => ({
          id: ws.id,
          name: ws.name,
          createdAt: ws.createdAt,
          updatedAt: ws.updatedAt,
          path: prevPathById.get(ws.id)
        }));
      });
      setCurrentWorkspaceState((prev) => {
        if (fetched.length === 0) return prev;
        if (!prev) return fetched[0];
        const matched = fetched.find((ws) => ws.id === prev.id);
        return matched ? { ...prev, ...matched } : fetched[0];
      });
      return fetched;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load workspaces';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  const createWorkspace = useCallback(async (name: string): Promise<WorkspaceItem> => {
    const created = await workspacesClient.create({ name: name.trim() });
    const nextWorkspace: WorkspaceItem = {
      id: created.id,
      name: created.name,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt,
      path: created.path
    };

    setWorkspacesState((prev) => [
      ...prev.filter((item) => item.id !== nextWorkspace.id),
      nextWorkspace
    ]);
    setCurrentWorkspaceState(nextWorkspace);
    setWorkspacePath(nextWorkspace.path ?? null);

    return nextWorkspace;
  }, []);

  const deleteWorkspace = useCallback(
    async (workspaceId: string): Promise<void> => {
      await workspacesClient.delete(workspaceId);

      const remaining = workspaces.filter((item) => item.id !== workspaceId);
      setWorkspacesState(remaining);

      if (currentWorkspace?.id === workspaceId) {
        const fallback = remaining[0] ?? null;
        setCurrentWorkspaceState(fallback);
        setWorkspacePath(fallback?.path ?? null);
      }
    },
    [workspaces, currentWorkspace?.id]
  );

  const refreshProjects = useCallback(
    async (workspaceIdOverride?: string): Promise<ProjectObject[]> => {
      const targetWorkspaceId = workspaceIdOverride ?? currentWorkspace?.id;
      const requestId = ++projectsRequestIdRef.current;

      if (!targetWorkspaceId) {
        setProjects([]);
        setTotalProjects(0);
        setIsLoadingProjects(false);
        setProjectsError(null);
        return [];
      }

      setIsLoadingProjects(true);
      setProjectsError(null);

      try {
        const data = await projectsClient.list({ workspaceId: targetWorkspaceId });
        if (requestId === projectsRequestIdRef.current) {
          setProjects(data.projects);
          setTotalProjects(data.total);
        }
        return data.projects;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to fetch projects';
        if (requestId === projectsRequestIdRef.current) {
          setProjectsError(message);
          setProjects([]);
          setTotalProjects(0);
        }
        throw err;
      } finally {
        if (requestId === projectsRequestIdRef.current) {
          setIsLoadingProjects(false);
        }
      }
    },
    [currentWorkspace?.id]
  );

  const deleteProjects = useCallback(async (projectIds: string[]): Promise<void> => {
    if (projectIds.length === 0) return;

    const deletedIds: string[] = [];
    try {
      for (const projectId of projectIds) {
        await projectsClient.delete(projectId);
        deletedIds.push(projectId);
      }
    } finally {
      if (deletedIds.length > 0) {
        const deletedSet = new Set(deletedIds);
        setProjects((prev) => prev.filter((p) => !deletedSet.has(p.id)));
        setTotalProjects((prev) => Math.max(0, prev - deletedIds.length));
      }
    }
  }, []);

  useEffect(() => {
    if (!currentWorkspace?.id) {
      projectsRequestIdRef.current += 1;
      setProjects([]);
      setTotalProjects(0);
      setProjectsError(null);
      setIsLoadingProjects(false);
      return;
    }

    void refreshProjects(currentWorkspace.id).catch((err) => {
      console.error('Failed to fetch workspace projects:', err);
    });
  }, [currentWorkspace?.id, refreshProjects]);

  return (
    <WorkspaceContext.Provider
      value={{
        workspacePath,
        setWorkspacePath,
        workspaces,
        currentWorkspace,
        isLoading,
        error,
        projects,
        totalProjects,
        isLoadingProjects,
        projectsError,
        setWorkspaces,
        setCurrentWorkspace,
        selectWorkspace,
        refreshWorkspaces,
        createWorkspace,
        deleteWorkspace,
        refreshProjects,
        deleteProjects
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextType {
  const context = useContext(WorkspaceContext);

  if (!context) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }

  return context;
}
