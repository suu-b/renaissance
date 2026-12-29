import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Wizard, { type WizardStep } from '../ui/Wizard';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import Typography from '../ui/Typography';
import { useToast } from '../ui/Toast';
import { useWorkspace } from '../../context/WorkspaceContext';
import { projectsClient } from '../../api';
import { DISPLAY_LIMITS, truncateText } from '../../utils/truncate';
import type { ProjectObject } from '@renaissance/shared';
import createWizardHero from '../../assets/create_wizard_hero.png';

type CreateProjectWizardProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (project: ProjectObject) => void;
};

export default function CreateProjectWizard({
  isOpen,
  onClose,
  onCreated
}: CreateProjectWizardProps): React.JSX.Element {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { currentWorkspace, refreshProjects } = useWorkspace();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setName('');
      setDescription('');
    }
  }, [isOpen]);

  const steps: WizardStep[] = [
    {
      id: 'name',
      title: 'Name your project',
      description: 'Choose a clear, memorable title for your literary work.',
      size: 'sm',
      onNext: () => {
        if (name.trim().length < 2) {
          toast.alert('Project name must be at least 2 characters');
          return false;
        }
        return true;
      },
      content: (
        <FormField label="Project Name" htmlFor="wizard-project-name" required>
          <Input
            id="wizard-project-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="A creative name for your project"
          />
        </FormField>
      )
    },
    {
      id: 'description',
      title: 'Add a description',
      description: 'Outline your premise, themes, or goals for this project.',
      size: 'md',
      onNext: () => {
        if (description.trim().length < 10) {
          toast.alert('Description must be at least 10 characters');
          return false;
        }
        return true;
      },
      content: (
        <FormField label="Description" htmlFor="wizard-project-description" required>
          <Textarea
            id="wizard-project-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your project's purpose, themes, or story..."
            rows={5}
          />
        </FormField>
      )
    },
    {
      id: 'review',
      title: 'Review & create',
      description: 'Confirm your details before initializing the project workspace.',
      size: 'md',
      nextLabel: 'Create Project',
      onNext: async () => {
        if (!currentWorkspace?.id) {
          toast.alert('Please select or create a workspace first');
          return false;
        }

        try {
          const project = await projectsClient.create({
            workspaceId: currentWorkspace.id,
            name: name.trim(),
            description: description.trim(),
            isPrivate: true
          });
          void refreshProjects().catch((err) => {
            console.error('Failed to refresh workspace projects:', err);
          });
          toast.info('Project created successfully!');
          onClose();
          if (onCreated) {
            onCreated(project);
          } else {
            navigate(`/project/${project.id}`);
          }
          return false;
        } catch (err) {
          console.error('Failed to create project:', err);
          toast.error(
            err instanceof Error ? err.message : 'Failed to create project. Please try again.'
          );
          return false;
        }
      },
      content: (() => {
        const trimmedName = name.trim();
        const trimmedDescription = description.trim();
        const displayName = truncateText(trimmedName, DISPLAY_LIMITS.wizardName);
        const displayDescription = truncateText(
          trimmedDescription,
          DISPLAY_LIMITS.wizardDescription
        );
        return (
          <div className="space-y-6">
            <div>
              <Typography variant="small" className="uppercase tracking-wider text-foreground/45">
                Project Name
              </Typography>
              <Typography
                variant="lead"
                className="mt-1.5 font-semibold text-foreground break-words"
                title={displayName.truncated ? trimmedName : undefined}
              >
                {displayName.value}
              </Typography>
            </div>

            <div>
              <Typography variant="small" className="uppercase tracking-wider text-foreground/45">
                Description
              </Typography>
              <Typography
                variant="p"
                className="mt-1.5 text-foreground/75 leading-relaxed break-words"
                title={displayDescription.truncated ? trimmedDescription : undefined}
              >
                {displayDescription.value}
              </Typography>
            </div>
          </div>
        );
      })()
    }
  ];

  return (
    <Wizard
      isOpen={isOpen}
      title="New Project"
      banner={
        <img
          src={createWizardHero}
          alt="Create project illustration"
          className="h-32 w-auto object-contain select-none mix-blend-multiply"
        />
      }
      steps={steps}
      onClose={onClose}
    />
  );
}
