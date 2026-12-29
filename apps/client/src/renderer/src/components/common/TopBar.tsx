import React, { useEffect, useRef, useState } from 'react';
import { FiLoader, FiMenu } from 'react-icons/fi';
import { LuUserRound } from 'react-icons/lu';

import { config } from '../../config';

import Image from '../ui/Image';
import Button from '../ui/Button';
import Logo from '../ui/Logo';
import ControlPanel from './ControlPanel';
import UserProfilePopover from '../ui/UserProfilePopover';
import PreferencesPopover from '../ui/PreferencesPopover';
import Breadcrumbs from '../ui/Breadcrumbs';
import WorkspaceSwitcher from './WorkspaceSwitcher';
import CreateWorkspacePopover from './CreateWorkspacePopover';
import DeleteWorkspaceButton from './DeleteWorkspaceButton';

import { useAuth } from '../../context/AuthContext';
import { useBreadcrumb } from '../../context/BreadcrumbContext';
import { useToast } from '../ui/Toast';

type TopBarProps = {
  onMenuClick?: () => void;
};

export default function TopBar({ onMenuClick }: TopBarProps): React.JSX.Element {
  const { user } = useAuth();
  const { breadcrumbs } = useBreadcrumb();
  const { toast } = useToast();
  const [isOpeningFeedback, setIsOpeningFeedback] = useState(false);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const handleOpenFeedback = async (): Promise<void> => {
    if (isOpeningFeedback) return;

    setIsOpeningFeedback(true);
    try {
      await window.api.openExternal(config.GET_RENAISSANCE_FEEDBACK_URL);
      feedbackTimerRef.current = window.setTimeout(() => {
        setIsOpeningFeedback(false);
        feedbackTimerRef.current = null;
      }, 20_000);
    } catch (error) {
      console.error('Failed to open feedback URL:', error);
      toast.error('Failed to open feedback form');
      setIsOpeningFeedback(false);
    }
  };

  return (
    <div className="flex justify-between items-center py-2 px-5 border-b border-gray-200">
      <div className="flex items-center gap-4 min-w-0">
        {config.ENABLE_NAVIGATION && (
          <button
            onClick={onMenuClick}
            className="w-8 h-8 flex items-center justify-center rounded hover:bg-foreground/10 transition-colors text-foreground/70 hover:text-foreground"
            title="Toggle Sidebar"
          >
            <FiMenu className="text-lg" />
          </button>
        )}
        <Logo size="md" />
        <div className="flex items-center gap-1.5 shrink-0">
          <WorkspaceSwitcher />
          <CreateWorkspacePopover />
          <DeleteWorkspaceButton />
        </div>
        {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
      </div>
      <div className="flex items-center gap-4">
        <Button
          variant="secondary"
          size="sm"
          external={!isOpeningFeedback}
          disabled={isOpeningFeedback}
          onClick={() => void handleOpenFeedback()}
        >
          {isOpeningFeedback ? (
            <FiLoader className="text-sm animate-spin" aria-label="Opening feedback" />
          ) : (
            'Feedback'
          )}
        </Button>
        <PreferencesPopover />
        {user && (
          <UserProfilePopover user={user}>
            <div className="relative group cursor-pointer">
              {user.avatar ? (
                <Image
                  src={user.avatar}
                  alt={user.name}
                  variant="pfp"
                  size="sm"
                  className="ring-1 ring-transparent group-hover:ring-foreground/30 transition-all duration-200"
                />
              ) : (
                <div
                  className="w-9 h-9 flex items-center justify-center rounded-full text-foreground/75 group-hover:bg-foreground/8 group-hover:text-foreground transition-colors"
                  aria-label="User Profile"
                >
                  <LuUserRound className="w-4 h-4" />
                </div>
              )}
            </div>
          </UserProfilePopover>
        )}
        <ControlPanel />
      </div>
    </div>
  );
}
