import React, { useCallback, useEffect } from 'react';
import { FiChevronDown } from 'react-icons/fi';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../context/WorkspaceContext';
import Dropdown, { DropdownItem, DropdownLabel } from '../ui/Dropdown';
import { useToast } from '../ui/Toast';
import Typography from '../ui/Typography';
import { DISPLAY_LIMITS, truncateText } from '../../utils/truncate';

export default function WorkspaceSwitcher(): React.JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const { workspaces, currentWorkspace, isLoading, selectWorkspace, refreshWorkspaces } =
    useWorkspace();
  const { toast } = useToast();

  const loadWorkspaces = useCallback(async (): Promise<void> => {
    try {
      await refreshWorkspaces();
    } catch (error) {
      console.error('Failed to fetch workspaces:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to fetch workspaces');
    }
  }, [refreshWorkspaces, toast]);

  useEffect(() => {
    void loadWorkspaces();
  }, [loadWorkspaces]);

  const activeName = currentWorkspace?.name ?? (isLoading ? 'Loading...' : 'Workspace');
  const displayActiveName = truncateText(activeName, DISPLAY_LIMITS.workspaceName);

  return (
    <Dropdown
      align="left"
      panelClassName="w-64 p-1.5"
      onOpenChange={(open) => {
        if (open) {
          void loadWorkspaces();
        }
      }}
      trigger={({ isOpen, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          title={`Workspace: ${activeName}`}
          className={`inline-flex items-center justify-between gap-3 h-9 min-w-[140px] px-3.5 rounded border text-sm transition-colors cursor-pointer ${
            isOpen
              ? 'bg-foreground/8 border-foreground/25 text-foreground'
              : 'border-foreground/15 text-foreground/80 hover:bg-foreground/5 hover:border-foreground/25 hover:text-foreground'
          }`}
        >
          <Typography variant="p" as="span" className="text-sm font-medium truncate max-w-[180px]">
            {displayActiveName.value}
          </Typography>
          <FiChevronDown
            className={`w-4 h-4 text-foreground/50 shrink-0 transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      )}
    >
      {({ close }) => (
        <>
          <DropdownLabel className="border-b border-foreground/10 mb-1 pb-1.5">
            Workspaces
          </DropdownLabel>
          <div className="max-h-64 overflow-y-auto space-y-0.5">
            {isLoading && workspaces.length === 0 ? (
              <Typography variant="muted" className="px-2.5 py-2 text-xs">
                Loading workspaces...
              </Typography>
            ) : workspaces.length === 0 ? (
              <Typography variant="muted" className="px-2.5 py-2 text-xs">
                No workspaces available
              </Typography>
            ) : (
              workspaces.map((ws) => {
                const displayName = truncateText(ws.name, DISPLAY_LIMITS.workspaceName);
                return (
                  <DropdownItem
                    key={ws.id}
                    selected={currentWorkspace?.id === ws.id}
                    onClick={() => {
                      selectWorkspace(ws);
                      close();
                      if (location.pathname.startsWith('/project/')) {
                        navigate('/dashboard');
                      }
                    }}
                  >
                    <span title={displayName.truncated ? ws.name : undefined}>
                      {displayName.value}
                    </span>
                  </DropdownItem>
                );
              })
            )}
          </div>
        </>
      )}
    </Dropdown>
  );
}
