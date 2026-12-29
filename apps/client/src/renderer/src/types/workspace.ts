import { ReactNode } from 'react';
import type { ProjectObject } from '@renaissance/shared';

export type WorkspaceItem = {
  id: string;
  name: string;
  path?: string;
  createdAt?: Date;
  updatedAt?: Date;
};

// Types
export type WorkspaceContextType = {
  workspacePath: string | null;
  setWorkspacePath: (path: string | null) => void;
  workspaces: WorkspaceItem[];
  currentWorkspace: WorkspaceItem | null;
  isLoading: boolean;
  error: string | null;
  projects: ProjectObject[];
  totalProjects: number;
  isLoadingProjects: boolean;
  projectsError: string | null;
  setWorkspaces: (workspaces: WorkspaceItem[]) => void;
  setCurrentWorkspace: (workspace: WorkspaceItem | null) => void;
  selectWorkspace: (workspace: WorkspaceItem) => void;
  refreshWorkspaces: () => Promise<WorkspaceItem[]>;
  createWorkspace: (name: string) => Promise<WorkspaceItem>;
  deleteWorkspace: (workspaceId: string) => Promise<void>;
  refreshProjects: (workspaceIdOverride?: string) => Promise<ProjectObject[]>;
  deleteProjects: (projectIds: string[]) => Promise<void>;
};

export type WorkspaceProviderProps = {
  children: ReactNode;
};
