import { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import Page from '@renderer/components/layout/Page';
import BackLink from '@renderer/components/ui/BackLink';
import ToolKit from '@renderer/components/common/ToolKit';
import ChapterReader from '@renderer/components/ui/ChapterReader';
import ChapterWriteView from '@renderer/components/common/ChapterWriteView';
import Modal from '@renderer/components/ui/Modal';
import Input from '@renderer/components/ui/Input';
import { useToast } from '@renderer/components/ui/Toast';
import { useProject } from '@renderer/context/ProjectContext';
import { useBreadcrumb } from '@renderer/context/BreadcrumbContext';
import { usePreferences } from '@renderer/context/PreferencesContext';
import { chaptersClient } from '@renderer/api';

type EditorNode = {
  type: string;
  children: Array<{ text: string }>;
};

export default function Chapter() {
  const { projectId, chapterId } = useParams<{
    projectId: string;
    chapterId: string;
  }>();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode');
  const { toast } = useToast();

  const { getPreviousChapter, getNextChapter, deleteChapter, project, currentBranch, branches } =
    useProject();
  const { setBreadcrumbs } = useBreadcrumb();
  const { contentSize } = usePreferences();

  const [content, setContent] = useState<EditorNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updating, setUpdating] = useState(false);

  const [chapterName, setChapterName] = useState('');
  const [editChapterName, setEditChapterName] = useState('');

  const [showEditModal, setShowEditModal] = useState(false);
  const [showSavePopover, setShowSavePopover] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  const isWriteMode = mode === 'write';

  const draftKey = projectId && chapterId ? `renaissance:chapter:${projectId}:${chapterId}` : '';

  // Get current branch name
  const currentBranchName =
    branches.find((branch) => branch.id === currentBranch)?.name || 'Unknown Branch';

  useEffect(() => {
    const projectLabel = project?.name || 'Project';
    const chapterLabel = chapterName || 'Chapter';
    const modeLabel = isWriteMode ? ' (Editing)' : '';

    setBreadcrumbs([
      { label: 'Dashboard', path: '/dashboard' },
      { label: projectLabel, path: `/project/${projectId}` },
      { label: `${chapterLabel}${modeLabel}` }
    ]);
  }, [project, projectId, chapterName, isWriteMode, setBreadcrumbs]);

  const previousChapter = chapterId ? getPreviousChapter(chapterId) : null;

  const nextChapter = chapterId ? getNextChapter(chapterId) : null;

  useEffect(() => {
    const fetchChapter = async () => {
      if (!projectId || !chapterId) {
        toast.error('Chapter information is missing');
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const chapterData = await chaptersClient.getContent(chapterId, currentBranch || undefined);

        setChapterName(chapterData.name || '');

        const localDraft = draftKey ? localStorage.getItem(draftKey) : null;

        if (localDraft) {
          try {
            const parsedDraft: EditorNode[] = JSON.parse(localDraft);

            if (Array.isArray(parsedDraft)) {
              setContent(parsedDraft);
              toast.info('Loaded from local draft');
              return;
            }

            localStorage.removeItem(draftKey);
          } catch (error) {
            console.error('Failed to parse local chapter draft:', error);
            localStorage.removeItem(draftKey);
          }
        }

        setContent(chapterData.content || []);
      } catch (error) {
        console.error('Failed to fetch chapter:', error);
        toast.error(error instanceof Error ? error.message : 'Failed to load chapter');
      } finally {
        setLoading(false);
      }
    };

    fetchChapter();
  }, [projectId, chapterId, draftKey, currentBranch, toast]);

  const handlePrevious = () => {
    if (previousChapter) {
      navigate(`/project/${projectId}/chapter/${previousChapter.id}?mode=${mode}`);
    }
  };

  const handleNext = () => {
    if (nextChapter) {
      navigate(`/project/${projectId}/chapter/${nextChapter.id}?mode=${mode}`);
    }
  };

  // ToolKit Edit button:
  // Opens the popup for changing the chapter name.
  const handleEditChapterName = () => {
    setEditChapterName(chapterName);
    setShowEditModal(true);
  };

  // ChapterReader Edit button:
  // Keeps the original behavior of entering content edit mode.
  const handleEditContent = () => {
    if (!projectId || !chapterId) return;

    navigate(`/project/${projectId}/chapter/${chapterId}?mode=write`);
  };

  const cancelEdit = () => {
    if (updating) return;

    setShowEditModal(false);
    setEditChapterName(chapterName);
  };

  const handleUpdateChapter = async () => {
    if (!chapterId) {
      toast.error('Chapter information is missing');
      return;
    }

    const trimmedName = editChapterName.trim();

    if (!trimmedName) {
      toast.alert('Chapter name is required');
      return;
    }

    setUpdating(true);

    try {
      await chaptersClient.update(chapterId, {
        name: trimmedName,
        branchId: currentBranch ?? undefined
      });

      setChapterName(trimmedName);
      setEditChapterName(trimmedName);
      setShowEditModal(false);

      toast.info('Chapter name updated successfully');
    } catch (error) {
      console.error('Failed to update chapter:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to update chapter');
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!chapterId || !projectId) return;

    try {
      await deleteChapter(chapterId);

      toast.info('Chapter deleted successfully');
      navigate(`/project/${projectId}`);
    } catch (error) {
      console.error('Failed to delete chapter:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete chapter');
    }
  };

  const handleSaveWithMessage = async () => {
    if (!projectId || !chapterId) {
      toast.error('Chapter information is missing');
      return;
    }

    setSaving(true);
    setShowSavePopover(false);

    try {
      await chaptersClient.saveContent(chapterId, {
        content,
        message: saveMessage.trim() || 'Update chapter',
        branchId: currentBranch || undefined,
        branch: currentBranch || undefined
      });

      if (draftKey) {
        localStorage.removeItem(draftKey);
      }

      toast.info('Chapter saved successfully');
      navigate(`/project/${projectId}/chapter/${chapterId}?mode=read`);
    } catch (error) {
      console.error('Failed to save chapter:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to save chapter');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelSave = () => {
    setShowSavePopover(false);
    setSaveMessage('');
  };

  const handleCancel = () => {
    if (draftKey && localStorage.getItem(draftKey)) {
      localStorage.removeItem(draftKey);
      toast.info('Draft discarded');
    }

    navigate(`/project/${projectId}/chapter/${chapterId}?mode=read`);
  };

  const handleContentChange = (value: string) => {
    try {
      const parsedContent: EditorNode[] = JSON.parse(value);

      setContent(parsedContent);

      if (draftKey) {
        localStorage.setItem(draftKey, JSON.stringify(parsedContent));
      }
    } catch (error) {
      console.error('Failed to parse editor content:', error);
      toast.error('Failed to process editor content');
    }
  };

  const handleLocalSave = () => {
    if (draftKey) {
      localStorage.setItem(draftKey, JSON.stringify(content));
      toast.info('Saved to local storage');
    }
  };

  const handleCommit = () => {
    setShowSavePopover(true);
    setSaveMessage('');
  };

  return (
    <Page variant={contentSize} className="min-h-[70vh]">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <BackLink fallbackPath={`/project/${projectId}`} />
          <div className="mt-2 text-sm text-muted-foreground">
            Branch: <span className="font-medium text-foreground">{currentBranchName}</span>
          </div>
        </div>

        <div className="relative">
          <ToolKit
            size="sm"
            confirm={true}
            confirmTitle="Delete Chapter"
            confirmContent="Are you sure you want to delete this chapter? This action cannot be undone."
            onDelete={handleDelete}
            onEdit={handleEditChapterName}
            onLocalSave={handleLocalSave}
            onCommit={handleCommit}
            onCancel={handleCancel}
            commitConfirm={false}
            cancelConfirmTitle="Cancel Editing"
            cancelConfirmContent="Are you sure you want to cancel? Any unsaved changes will be lost."
            showSaveCancel={isWriteMode}
            showLocalSave={isWriteMode}
            showCommit={isWriteMode}
            showNew={false}
          />

          {showSavePopover && (
            <div className="absolute right-0 top-full mt-2 z-50 w-80 bg-background border border-foreground/15 rounded-lg shadow-lg backdrop-blur-sm">
              <div className="p-5 space-y-4">
                <div>
                  <p className="text-sm font-medium text-foreground/90 mb-1">
                    Commit Message (Optional)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Add a custom message for this save, or leave empty
                  </p>
                </div>

                <Input
                  value={saveMessage}
                  onChange={(e) => setSaveMessage(e.target.value)}
                  placeholder="We have a horrible alternative tho lol"
                  className="w-full"
                  disabled={saving}
                />

                <div className="flex gap-2">
                  <button
                    onClick={handleCancelSave}
                    disabled={saving}
                    className="flex-1 px-4 py-2 text-sm font-medium rounded-md border border-foreground/20 text-foreground/80 hover:bg-foreground/5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveWithMessage}
                    disabled={saving}
                    className="flex-1 px-4 py-2 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={showEditModal}
        title="Edit Chapter"
        content=""
        onConfirm={handleUpdateChapter}
        onCancel={cancelEdit}
      >
        <div className="w-full space-y-6">
          <div className="space-y-2">
            <label
              htmlFor="edit-chapter-name"
              className="block text-sm font-medium text-foreground"
            >
              Chapter Name
            </label>

            <Input
              id="edit-chapter-name"
              value={editChapterName}
              onChange={(event) => setEditChapterName(event.target.value)}
              placeholder="Enter chapter name"
              className="w-full"
              disabled={updating}
            />
          </div>

          {updating && (
            <div className="rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
              Updating chapter...
            </div>
          )}
        </div>
      </Modal>

      {saving && (
        <div className="mb-4 rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          Saving chapter...
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-muted-foreground">Loading chapter...</div>
      ) : isWriteMode ? (
        <ChapterWriteView
          title={chapterName || 'Chapter'}
          initialValue={content}
          onChange={handleContentChange}
        />
      ) : (
        <ChapterReader
          title={chapterName || 'Chapter'}
          content={content}
          onPrevious={handlePrevious}
          onNext={handleNext}
          onEdit={handleEditContent}
        />
      )}
    </Page>
  );
}
