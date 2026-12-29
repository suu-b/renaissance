import React, { useState } from 'react';
import { FiTrash2 } from 'react-icons/fi';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import Modal from '../ui/Modal';
import { useToast } from '../ui/Toast';

/**
 * TopBar delete button that opens a confirmation Modal before deleting the active workspace.
 */
export default function DeleteWorkspaceButton(): React.JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { currentWorkspace, workspaces, deleteWorkspace } = useWorkspace();
  const isLastWorkspace = workspaces.length <= 1;

  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleConfirmDelete = async (): Promise<void> => {
    if (!currentWorkspace) return;

    const targetId = currentWorkspace.id;
    const targetName = currentWorkspace.name;
    setIsModalOpen(false);

    try {
      await deleteWorkspace(targetId);
      toast.info(`Deleted workspace "${targetName}"`);
      if (location.pathname.startsWith('/project/')) {
        navigate('/dashboard');
      }
    } catch (err) {
      console.error('Failed to delete workspace:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to delete workspace');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        disabled={!currentWorkspace || isLastWorkspace}
        className={`w-9 h-9 flex items-center justify-center rounded-full border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
          isModalOpen
            ? 'bg-foreground/8 border-foreground/25 text-foreground'
            : 'border-foreground/15 text-foreground/70 hover:bg-foreground/5 hover:border-foreground/25 hover:text-foreground'
        }`}
        title={isLastWorkspace ? 'At least one workspace is required' : 'Delete Workspace'}
        aria-label="Delete Workspace"
      >
        <FiTrash2 className="w-3.5 h-3.5" />
      </button>

      <Modal
        isOpen={isModalOpen}
        title="Delete Workspace"
        content="Are you sure you want to delete this workspace? This action cannot be undone."
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setIsModalOpen(false)}
      />
    </>
  );
}
