import React, { useEffect, useState } from 'react';
import Wizard, { type WizardStep } from '../ui/Wizard';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Typography from '../ui/Typography';
import { useToast } from '../ui/Toast';
import { chaptersClient } from '../../api';
import { DISPLAY_LIMITS, truncateText } from '../../utils/truncate';
import type { ChapterObject } from '@renaissance/shared';
import createWizardHero from '../../assets/create_wizard_hero.png';

type CreateChapterWizardProps = {
  isOpen: boolean;
  projectId?: string;
  branchId?: string | null;
  branchName?: string;
  onClose: () => void;
  onCreated?: (chapter: ChapterObject) => void | Promise<void>;
};

export default function CreateChapterWizard({
  isOpen,
  projectId,
  branchId,
  branchName,
  onClose,
  onCreated
}: CreateChapterWizardProps): React.JSX.Element {
  const { toast } = useToast();

  const [name, setName] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setName('');
    }
  }, [isOpen]);

  const steps: WizardStep[] = [
    {
      id: 'details',
      title: 'Name your chapter',
      description: 'Give this chapter a title to anchor its document.',
      size: 'sm',
      onNext: () => {
        if (name.trim().length < 1) {
          toast.alert('Chapter name is required');
          return false;
        }
        if (!projectId) {
          toast.error('Project ID is missing');
          return false;
        }
        if (!branchId) {
          toast.alert('No branch selected. Please select a branch first.');
          return false;
        }
        return true;
      },
      content: (() => {
        const displayBranch = branchName ? truncateText(branchName, DISPLAY_LIMITS.branchName) : null;
        return (
          <div className="flex flex-col gap-4">
            {branchName && displayBranch && (
              <Typography
                variant="small"
                className="text-foreground/60"
                title={displayBranch.truncated ? branchName : undefined}
              >
                Target branch:{' '}
                <span className="font-semibold text-foreground">{displayBranch.value}</span>
              </Typography>
            )}

            <FormField label="Chapter Name" htmlFor="wizard-chapter-name" required>
              <Input
                id="wizard-chapter-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Chapter 1: The Beginning"
              />
            </FormField>
          </div>
        );
      })()
    },
    {
      id: 'confirm',
      title: 'Review & create',
      description: 'Confirm your chapter details before creating it on the branch.',
      size: 'sm',
      nextLabel: 'Create Chapter',
      onNext: async () => {
        if (!projectId || !branchId) {
          toast.error('Project or branch information is missing');
          return false;
        }

        try {
          const chapter = await chaptersClient.create({
            projectId,
            name: name.trim(),
            branchId
          });
          toast.info('Chapter created successfully!');
          await onCreated?.(chapter);
          onClose();
          return false;
        } catch (err) {
          console.error('Failed to create chapter:', err);
          toast.error(
            err instanceof Error ? err.message : 'Failed to create chapter. Please try again.'
          );
          return false;
        }
      },
      content: (() => {
        const trimmedName = name.trim();
        const displayName = truncateText(trimmedName, DISPLAY_LIMITS.wizardName);
        const displayBranch = branchName ? truncateText(branchName, DISPLAY_LIMITS.branchName) : null;
        return (
          <div className="space-y-6">
            <div>
              <Typography variant="small" className="uppercase tracking-wider text-foreground/45">
                Chapter Name
              </Typography>
              <Typography
                variant="lead"
                className="mt-1.5 font-semibold text-foreground break-words"
                title={displayName.truncated ? trimmedName : undefined}
              >
                {displayName.value}
              </Typography>
            </div>

            {branchName && displayBranch && (
              <div>
                <Typography variant="small" className="uppercase tracking-wider text-foreground/45">
                  Branch
                </Typography>
                <Typography
                  variant="p"
                  className="mt-1.5 text-foreground/75 break-words"
                  title={displayBranch.truncated ? branchName : undefined}
                >
                  {displayBranch.value}
                </Typography>
              </div>
            )}
          </div>
        );
      })()
    }
  ];

  return (
    <Wizard
      isOpen={isOpen}
      title="New Chapter"
      banner={
        <img
          src={createWizardHero}
          alt="Create chapter illustration"
          className="h-32 w-auto object-contain select-none mix-blend-multiply"
        />
      }
      steps={steps}
      onClose={onClose}
    />
  );
}
