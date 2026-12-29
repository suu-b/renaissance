import React, { useEffect, useRef, useState } from 'react';
import { FiCalendar, FiCheck, FiEdit2, FiFolder, FiMail, FiMapPin, FiX } from 'react-icons/fi';
import Typography from './Typography';
import Input from './Input';
import { useToast } from './Toast';
import { useAuth } from '../../context/AuthContext';
import { userClient } from '../../api';
import { UserProfile } from '../../types/auth';
import { DISPLAY_LIMITS, truncateText } from '../../utils/truncate';

type UserProfilePopoverProps = {
  user: UserProfile;
  children: React.ReactNode;
  className?: string;
};

export default function UserProfilePopover({
  user,
  children,
  className
}: UserProfilePopoverProps): React.JSX.Element {
  const { setUser } = useAuth();
  const { toast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(user.name);
  const [isSaving, setIsSaving] = useState(false);
  const [position, setPosition] = useState<{ left: string; right?: string }>({ left: '0' });
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) {
      setDraftName(user.name);
    }
  }, [user.name, isEditing]);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  const handleMouseEnter = (): void => {
    if (containerRef.current) {
      const containerRect = containerRef.current.getBoundingClientRect();
      const popoverWidth = 288; // w-72 = 18rem = 288px
      const windowWidth = window.innerWidth;

      if (containerRect.right + popoverWidth > windowWidth) {
        setPosition({ left: 'auto', right: '0' });
      } else {
        setPosition({ left: '0', right: 'auto' });
      }

      setIsOpen(true);
    }
  };

  const handleMouseLeave = (): void => {
    if (isEditing || isSaving) return;
    setIsOpen(false);
  };

  const handleStartEdit = (): void => {
    setDraftName(user.name);
    setIsEditing(true);
  };

  const handleCancelEdit = (): void => {
    if (isSaving) return;
    setDraftName(user.name);
    setIsEditing(false);
  };

  const handleSaveName = async (event?: React.FormEvent): Promise<void> => {
    event?.preventDefault();
    if (isSaving) return;

    const trimmed = draftName.trim();
    if (!trimmed) {
      toast.alert('Name cannot be empty');
      inputRef.current?.focus();
      return;
    }

    if (trimmed === user.name) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      const updated = await userClient.updateDisplayName(trimmed);
      const createdAtIso = updated.createdAt.toISOString();
      const updatedAtIso = updated.updatedAt.toISOString();

      await window.api?.saveUserProfile?.({
        id: updated.id,
        displayName: updated.displayName,
        createdAt: createdAtIso,
        updatedAt: updatedAtIso
      });

      setUser({
        ...user,
        name: updated.displayName,
        createdAt: createdAtIso
      });
      setIsEditing(false);
      toast.info('Profile name updated');
    } catch (error) {
      console.error('Failed to update profile name:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to update profile name');
    } finally {
      setIsSaving(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      handleCancelEdit();
    }
  };

  const formattedCreatedAt = user.createdAt ? new Date(user.createdAt).toLocaleDateString() : null;

  return (
    <div
      ref={containerRef}
      className="relative inline-block"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {children}

      {isOpen && (
        <div
          className={`absolute top-full pt-1.5 z-50 ${className ?? ''}`}
          style={{ left: position.left, right: position.right }}
        >
          <div className="w-72 bg-background border border-foreground/15 rounded-md shadow-md p-5 space-y-3">
            <div>
              {isEditing ? (
                <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
                  <Input
                    ref={inputRef}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Your name"
                    disabled={isSaving}
                    aria-label="Profile name"
                    className="h-8 text-sm px-2.5 py-1 flex-1 min-w-0"
                  />
                  <button
                    type="submit"
                    disabled={isSaving}
                    aria-label="Save name"
                    title="Save name"
                    className="w-7 h-7 shrink-0 rounded flex items-center justify-center text-foreground/80 hover:bg-foreground/10 hover:text-foreground disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <FiCheck className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={isSaving}
                    aria-label="Cancel editing name"
                    title="Cancel"
                    className="w-7 h-7 shrink-0 rounded flex items-center justify-center text-foreground/60 hover:bg-foreground/10 hover:text-foreground disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <FiX className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  {(() => {
                    const displayUser = truncateText(user.name, DISPLAY_LIMITS.userName);
                    return (
                      <Typography
                        variant="h4"
                        className="text-foreground/90 truncate"
                        title={displayUser.truncated ? user.name : undefined}
                      >
                        {displayUser.value}
                      </Typography>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    aria-label="Edit profile name"
                    title="Edit name"
                    className="w-7 h-7 shrink-0 rounded flex items-center justify-center text-foreground/50 hover:bg-foreground/8 hover:text-foreground transition-colors cursor-pointer"
                  >
                    <FiEdit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {user.username && user.username !== user.name && (
                <Typography variant="small" className="text-foreground/50">
                  @{user.username}
                </Typography>
              )}
            </div>

            {user.email && (
              <div className="flex items-center gap-2 text-foreground/60">
                <FiMail className="text-sm shrink-0" />
                <Typography variant="small" className="truncate">
                  {user.email}
                </Typography>
              </div>
            )}

            {user.location && (
              <div className="flex items-center gap-2 text-foreground/60">
                <FiMapPin className="text-sm shrink-0" />
                <Typography variant="small">{user.location}</Typography>
              </div>
            )}

            {typeof user.projectCount === 'number' && (
              <div className="flex items-center gap-2 text-foreground/60">
                <FiFolder className="text-sm shrink-0" />
                <Typography variant="small">
                  {user.projectCount} {user.projectCount === 1 ? 'project' : 'projects'}
                </Typography>
              </div>
            )}

            {formattedCreatedAt && formattedCreatedAt !== 'Invalid Date' && (
              <div className="flex items-center gap-2 text-foreground/60">
                <FiCalendar className="text-sm shrink-0" />
                <Typography variant="small">Joined {formattedCreatedAt}</Typography>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
