import React, { useState } from 'react';
import { FiPlus } from 'react-icons/fi';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import Button from '../ui/Button';
import Dropdown from '../ui/Dropdown';
import Input from '../ui/Input';
import { useToast } from '../ui/Toast';
import Typography from '../ui/Typography';

export default function CreateWorkspacePopover(): React.JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { workspaces, createWorkspace } = useWorkspace();

  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent, close: () => void): Promise<void> => {
    event.preventDefault();
    const trimmed = name.trim();

    if (!trimmed) {
      toast.alert('Workspace name is required');
      return;
    }

    if (workspaces.some((ws) => ws.name.toLowerCase() === trimmed.toLowerCase())) {
      toast.alert('A workspace with this name already exists');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createWorkspace(trimmed);
      toast.info(`Switched to "${created.name}"`);
      setName('');
      close();
      if (location.pathname.startsWith('/project/')) {
        navigate('/dashboard');
      }
    } catch (err) {
      console.error('Failed to create workspace:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to create workspace');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dropdown
      align="left"
      panelClassName="w-72 p-4"
      onOpenChange={(open) => {
        if (!open) {
          setName('');
        }
      }}
      trigger={({ isOpen, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          className={`w-9 h-9 flex items-center justify-center rounded-full border transition-colors cursor-pointer ${
            isOpen
              ? 'bg-foreground/8 border-foreground/25 text-foreground'
              : 'border-foreground/15 text-foreground/70 hover:bg-foreground/5 hover:border-foreground/25 hover:text-foreground'
          }`}
          title="New Workspace"
          aria-label="New Workspace"
        >
          <FiPlus className="w-4 h-4" />
        </button>
      )}
    >
      {({ close }) => (
        <form onSubmit={(e) => void handleSubmit(e, close)} className="flex flex-col gap-3">
          <Typography variant="small" className="font-semibold text-foreground">
            New Workspace
          </Typography>

          <Input
            id="topbar-new-workspace-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Workspace name"
            disabled={isSubmitting}
            autoFocus
            className="w-full px-3 py-2 text-xs rounded"
          />

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={close}
              disabled={isSubmitting}
              className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-foreground/55 hover:text-foreground transition-colors cursor-pointer disabled:opacity-40"
            >
              Cancel
            </button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              className="min-w-0 px-4 py-2 text-[11px]"
            >
              {isSubmitting ? 'Creating...' : 'Create'}
            </Button>
          </div>
        </form>
      )}
    </Dropdown>
  );
}
