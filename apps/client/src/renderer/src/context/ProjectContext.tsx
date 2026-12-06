import {
  createContext,
  useContext,
  useMemo,
  useState,
  useCallback,
  useRef,
  useEffect
} from 'react';
import type { ReactNode } from 'react';
import {
  type BranchObject,
  type ChapterObject,
  type ProjectObject,
  type GitCommit
} from '@renaissance/shared';
import { branchesClient, chaptersClient, projectsClient } from '@renderer/api';
import { useToast } from '@renderer/components/ui/Toast';
import { useWorkspace } from './WorkspaceContext';

type ProjectContextValue = {
  project: ProjectObject | null;
  chapters: ChapterObject[];
  history: GitCommit[];
  branches: BranchObject[];
  currentBranch: string | null;

  projectLoading: boolean;
  chaptersLoading: boolean;
  historyLoading: boolean;
  branchesLoading: boolean;

  fetchProject: () => Promise<void>;
  fetchChapters: (branchId?: string) => Promise<void>;
  fetchHistory: (branchId?: string) => Promise<void>;
  fetchBranches: () => Promise<void>;

  refreshProject: () => Promise<void>;
  refreshChapters: (branchId?: string) => Promise<void>;
  refreshHistory: (branchId?: string) => Promise<void>;
  refreshBranches: () => Promise<void>;

  getChapterIndex: (chapterId: string) => number;
  getPreviousChapter: (chapterId: string) => ChapterObject | null;
  getNextChapter: (chapterId: string) => ChapterObject | null;

  deleteChapter: (chapterId: string) => Promise<void>;
  bulkDeleteChapters: (chapterIds: string[]) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  deleteBranch: (branchId: string) => Promise<void>;
  switchBranch: (branchId: string) => Promise<void>;
  createBranch: (branchName: string) => Promise<void>;
};

const ProjectContext = createContext<ProjectContextValue | null>(null);

type ProjectProviderProps = {
  projectId: string | null;
  children: ReactNode;
};

export function ProjectProvider({ projectId, children }: ProjectProviderProps) {
  const { toast } = useToast();
  const { deleteProjects: deleteWorkspaceProjects } = useWorkspace();

  const [project, setProject] = useState<ProjectObject | null>(null);
  const [chapters, setChapters] = useState<ChapterObject[]>([]);
  const [history, setHistory] = useState<GitCommit[]>([]);
  const [branches, setBranches] = useState<BranchObject[]>([]);
  const [currentBranch, setCurrentBranch] = useState<string | null>(null);

  const [projectLoading, setProjectLoading] = useState(false);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [branchesLoading, setBranchesLoading] = useState(false);

  // Keep a ref to currentBranch so callbacks don't need currentBranch as a dependency,
  // preventing function recreation and cascade re-fetches when switching branches.
  const currentBranchRef = useRef<string | null>(null);
  currentBranchRef.current = currentBranch;

  /*
   * Fetch chapters for the current project.
   */
  const fetchChapters = useCallback(
    async (branchId?: string) => {
      if (!projectId) return;

      const targetBranchId = branchId || currentBranchRef.current || undefined;
      setChaptersLoading(true);

      try {
        const chapterList = await chaptersClient.list(projectId, targetBranchId);
        setChapters(chapterList);
      } catch (err) {
        console.error('Failed to fetch chapters:', err);
        toast.error(err instanceof Error ? err.message : 'Failed to load chapters');
      } finally {
        setChaptersLoading(false);
      }
    },
    [projectId, toast]
  );

  /*
   * Fetch history for an explicitly requested branch or current branch.
   */
  const fetchHistory = useCallback(
    async (branchId?: string) => {
      if (!projectId) return;

      const targetBranchId = branchId || currentBranchRef.current || undefined;
      setHistoryLoading(true);

      try {
        const commits = await projectsClient.getHistory(projectId, {
          limit: 30,
          branchId: targetBranchId
        });
        setHistory(commits);
      } catch (err) {
        console.error('Failed to fetch history:', err);
        toast.error(err instanceof Error ? err.message : 'Failed to load history');
      } finally {
        setHistoryLoading(false);
      }
    },
    [projectId, toast]
  );

  const fetchProject = useCallback(async () => {
    if (!projectId) return;

    setProjectLoading(true);

    try {
      const projectData = await projectsClient.getById(projectId);
      setProject(projectData);

      const defaultBranch = projectData.defaultBranch ?? null;

      // Set default branch on initial load if no branch is currently active
      const activeBranch = currentBranchRef.current || defaultBranch;
      if (!currentBranchRef.current && defaultBranch) {
        setCurrentBranch(defaultBranch);
      }

      if (activeBranch) {
        await Promise.all([fetchChapters(activeBranch), fetchHistory(activeBranch)]);
      } else {
        await fetchChapters();
        setHistory([]);
      }
    } catch (err) {
      console.error('Failed to fetch project:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to load project');
    } finally {
      setProjectLoading(false);
    }
  }, [projectId, fetchChapters, fetchHistory, toast]);

  const fetchBranches = useCallback(async () => {
    if (!projectId) return;

    setBranchesLoading(true);

    try {
      const branchList = await branchesClient.list(projectId);
      setBranches(branchList);
    } catch (err) {
      console.error('Failed to fetch branches:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to load branches');
    } finally {
      setBranchesLoading(false);
    }
  }, [projectId, toast]);

  useEffect(() => {
    if (projectId) {
      fetchProject();
      fetchBranches();
    } else {
      setProject(null);
      setChapters([]);
      setHistory([]);
      setBranches([]);
      setCurrentBranch(null);
    }
  }, [projectId, fetchProject, fetchBranches]);

  const refreshProject = useCallback(async () => {
    await fetchProject();
  }, [fetchProject]);

  const refreshChapters = useCallback(
    async (branchId?: string) => {
      await fetchChapters(branchId ?? currentBranchRef.current ?? undefined);
    },
    [fetchChapters]
  );

  const refreshHistory = useCallback(
    async (branchId?: string) => {
      await fetchHistory(branchId ?? currentBranchRef.current ?? undefined);
    },
    [fetchHistory]
  );

  const refreshBranches = useCallback(async () => {
    await fetchBranches();
  }, [fetchBranches]);

  const getChapterIndex = useCallback(
    (chapterId: string) => chapters.findIndex((chapter) => chapter.id === chapterId),
    [chapters]
  );

  const getPreviousChapter = useCallback(
    (chapterId: string) => {
      const index = chapters.findIndex((chapter) => chapter.id === chapterId);
      return index > 0 ? chapters[index - 1] : null;
    },
    [chapters]
  );

  const getNextChapter = useCallback(
    (chapterId: string) => {
      const index = chapters.findIndex((chapter) => chapter.id === chapterId);
      return index >= 0 && index < chapters.length - 1 ? chapters[index + 1] : null;
    },
    [chapters]
  );

  const deleteChapter = useCallback(
    async (chapterId: string) => {
      try {
        await chaptersClient.delete(chapterId, currentBranchRef.current ?? undefined);

        await Promise.all([
          refreshChapters(currentBranchRef.current ?? undefined),
          refreshHistory(currentBranchRef.current ?? undefined)
        ]);
      } catch (err) {
        console.error('Failed to delete chapter:', err);
        throw err;
      }
    },
    [refreshChapters, refreshHistory]
  );

  const bulkDeleteChapters = useCallback(
    async (chapterIds: string[]) => {
      try {
        await chaptersClient.bulkDelete(chapterIds, currentBranchRef.current ?? undefined);

        await Promise.all([
          refreshChapters(currentBranchRef.current ?? undefined),
          refreshHistory(currentBranchRef.current ?? undefined)
        ]);
      } catch (err) {
        console.error('Failed to bulk delete chapters:', err);
        throw err;
      }
    },
    [refreshChapters, refreshHistory]
  );

  const deleteProject = useCallback(
    async (projectIdToDelete: string) => {
      try {
        await deleteWorkspaceProjects([projectIdToDelete]);
      } catch (err) {
        console.error('Failed to delete project:', err);
        throw err;
      }
    },
    [deleteWorkspaceProjects]
  );

  const deleteBranch = useCallback(
    async (branchId: string) => {
      try {
        await branchesClient.delete(branchId);
        await refreshBranches();

        if (currentBranchRef.current === branchId && project) {
          const defaultBranch = project.defaultBranch ?? null;
          setCurrentBranch(defaultBranch);

          if (defaultBranch) {
            await Promise.all([fetchChapters(defaultBranch), fetchHistory(defaultBranch)]);
          } else {
            setChapters([]);
            setHistory([]);
          }
        }
      } catch (err) {
        console.error('Failed to delete branch:', err);
        throw err;
      }
    },
    [project, refreshBranches, fetchChapters, fetchHistory]
  );

  const switchBranch = useCallback(
    async (branchId: string) => {
      if (!projectId) return;

      setCurrentBranch(branchId);
      await Promise.all([fetchChapters(branchId), fetchHistory(branchId)]);
    },
    [projectId, fetchChapters, fetchHistory]
  );

  const createBranch = useCallback(
    async (branchName: string) => {
      if (!projectId) return;

      try {
        const activeBranchName = branches.find((b) => b.id === currentBranchRef.current)?.name;
        const newBranch = await branchesClient.create({
          projectId,
          name: branchName,
          ...(activeBranchName ? { fromBranch: activeBranchName } : {})
        });

        await switchBranch(newBranch.id);
        await refreshBranches();
      } catch (err) {
        console.error('Failed to create branch:', err);
        throw err;
      }
    },
    [projectId, branches, switchBranch, refreshBranches]
  );

  const value = useMemo<ProjectContextValue>(
    () => ({
      project,
      chapters,
      history,
      branches,
      currentBranch,

      projectLoading,
      chaptersLoading,
      historyLoading,
      branchesLoading,

      fetchProject,
      fetchChapters,
      fetchHistory,
      fetchBranches,

      refreshProject,
      refreshChapters,
      refreshHistory,
      refreshBranches,

      getChapterIndex,
      getPreviousChapter,
      getNextChapter,

      deleteChapter,
      bulkDeleteChapters,
      deleteProject,
      deleteBranch,
      switchBranch,
      createBranch
    }),
    [
      project,
      chapters,
      history,
      branches,
      currentBranch,

      projectLoading,
      chaptersLoading,
      historyLoading,
      branchesLoading,

      fetchProject,
      fetchChapters,
      fetchHistory,
      fetchBranches,

      refreshProject,
      refreshChapters,
      refreshHistory,
      refreshBranches,

      getChapterIndex,
      getPreviousChapter,
      getNextChapter,

      deleteChapter,
      bulkDeleteChapters,
      deleteProject,
      deleteBranch,
      switchBranch,
      createBranch
    ]
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject() {
  const context = useContext(ProjectContext);

  if (!context) {
    throw new Error('useProject must be used within a ProjectProvider');
  }

  return context;
}
