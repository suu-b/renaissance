import React, { useEffect, useMemo, useState } from 'react';
import { FiArrowLeft, FiArrowRight, FiCheck, FiX } from 'react-icons/fi';
import Modal from './Modal';
import Button from './Button';
import Typography from './Typography';

export type WizardSize = 'sm' | 'md' | 'lg' | 'xl';

const WIZARD_SIZE_CLASSES: Record<WizardSize, string> = {
  sm: 'max-w-xl',
  md: 'max-w-2xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl'
};

export type WizardControls = {
  currentStepId: string;
  currentStepIndex: number;
  totalSteps: number;
  isFirstStep: boolean;
  isLastStep: boolean;
  isSubmitting: boolean;
  goTo: (stepId: string) => void;
  next: () => Promise<void>;
  back: () => void;
  close: () => void;
};

export type WizardStep = {
  id: string;
  title: string;
  description?: string;
  /** Optional label override; defaults to `Step ${displayNumber}` */
  stepLabel?: string;
  /** Popup width override for this step */
  size?: WizardSize;
  /** Hide the standard Step label + title + progress header (useful for loading/result states) */
  hideStepHeader?: boolean;
  /** Exclude this step from the step count / progress bar (e.g. terminal or loading steps) */
  isAuxiliary?: boolean;
  nextLabel?: string;
  backLabel?: string;
  cancelLabel?: string;
  hideBack?: boolean;
  hideNext?: boolean;
  hideCancel?: boolean;
  disableNext?: boolean;
  /**
   * Optional hook executed when clicking Next/Finish.
   * Return `false` to stay on this step, a `stepId` string to jump/branch,
   * or `true` / `void` to advance to the next sequential step.
   */
  onNext?: () => boolean | string | void | Promise<boolean | string | void>;
  content: React.ReactNode | ((controls: WizardControls) => React.ReactNode);
};

export type WizardProps = {
  isOpen: boolean;
  steps: WizardStep[];
  /** Optional overall wizard heading shown in the quiet top meta bar */
  title?: string;
  /** Default popup size when a step does not specify its own `size` */
  size?: WizardSize;
  initialStepId?: string;
  /** Controlled step ID if caller manages branching/async transitions externally */
  activeStepId?: string;
  onStepChange?: (stepId: string) => void;
  onComplete?: () => void | Promise<void>;
  onClose: () => void;
  showProgress?: boolean;
  banner?: React.ReactNode;
  className?: string;
};

export default function Wizard({
  isOpen,
  steps,
  title,
  size = 'md',
  initialStepId,
  activeStepId,
  onStepChange,
  onComplete,
  onClose,
  showProgress = true,
  banner,
  className
}: WizardProps): React.JSX.Element | null {
  const defaultStepId = initialStepId ?? steps[0]?.id ?? '';
  const [internalStepId, setInternalStepId] = useState<string>(defaultStepId);
  const [history, setHistory] = useState<string[]>([defaultStepId]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isControlled = activeStepId !== undefined;
  const currentStepId = isControlled ? activeStepId : internalStepId;

  useEffect(() => {
    if (!isOpen) {
      setInternalStepId(defaultStepId);
      setHistory([defaultStepId]);
      setIsSubmitting(false);
    }
  }, [isOpen, defaultStepId]);

  const currentStepIndex = useMemo(
    () => Math.max(0, steps.findIndex((s) => s.id === currentStepId)),
    [steps, currentStepId]
  );

  const currentStep = steps[currentStepIndex];

  const primarySteps = useMemo(() => steps.filter((s) => !s.isAuxiliary), [steps]);
  const primaryStepIndex = useMemo(() => {
    if (!currentStep) return 0;
    const idx = primarySteps.findIndex((s) => s.id === currentStep.id);
    return idx >= 0 ? idx : 0;
  }, [primarySteps, currentStep]);

  if (!isOpen || !currentStep) {
    return null;
  }

  const resolvedSize: WizardSize = currentStep.size ?? size;
  const maxWidth = WIZARD_SIZE_CLASSES[resolvedSize];

  const isFirstStep = history.length <= 1 && currentStepIndex === 0;
  const nextPrimaryStep = steps
    .slice(currentStepIndex + 1)
    .find((step) => !step.isAuxiliary);
  const isLastStep = !nextPrimaryStep && currentStepIndex === steps.length - 1;

  const setStep = (nextId: string, pushHistory = true) => {
    if (!isControlled) {
      setInternalStepId(nextId);
    }
    if (pushHistory) {
      setHistory((prev) => (prev[prev.length - 1] === nextId ? prev : [...prev, nextId]));
    }
    onStepChange?.(nextId);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    onClose();
  };

  const handleBack = () => {
    if (isSubmitting) return;
    if (history.length > 1) {
      const nextHistory = history.slice(0, -1);
      const prevId = nextHistory[nextHistory.length - 1];
      setHistory(nextHistory);
      if (!isControlled) {
        setInternalStepId(prevId);
      }
      onStepChange?.(prevId);
      return;
    }

    if (currentStepIndex > 0) {
      const prevId = steps[currentStepIndex - 1].id;
      setStep(prevId, false);
    }
  };

  const handleNext = async () => {
    if (isSubmitting || currentStep.disableNext) return;

    setIsSubmitting(true);
    try {
      const result = await currentStep.onNext?.();

      if (result === false) {
        return;
      }

      if (typeof result === 'string') {
        setStep(result, true);
        return;
      }

      if (currentStepIndex < steps.length - 1) {
        setStep(steps[currentStepIndex + 1].id, true);
        return;
      }

      await onComplete?.();
    } finally {
      setIsSubmitting(false);
    }
  };

  const controls: WizardControls = {
    currentStepId: currentStep.id,
    currentStepIndex,
    totalSteps: primarySteps.length || steps.length,
    isFirstStep,
    isLastStep,
    isSubmitting,
    goTo: (stepId: string) => setStep(stepId, true),
    next: handleNext,
    back: handleBack,
    close: handleClose
  };

  const stepNumber = primaryStepIndex + 1;
  const totalPrimary = primarySteps.length || steps.length;
  const stepLabel = currentStep.stepLabel ?? `Step ${stepNumber}`;

  const showFooter =
    !currentStep.hideCancel || (!currentStep.hideBack && !isFirstStep) || !currentStep.hideNext;

  return (
    <Modal
      isOpen={isOpen}
      onCancel={handleClose}
      maxWidth={maxWidth}
      contentClassName="p-8 sm:p-10"
      showDefaultButtons={false}
      className={className}
    >
      <div className="flex flex-col">
        {/* Quiet top bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs uppercase tracking-widest text-foreground/45">
            {title && <span className="font-semibold text-foreground/65">{title}</span>}
            {title && !currentStep.hideStepHeader && !currentStep.isAuxiliary && (
              <span aria-hidden="true">·</span>
            )}
            {!currentStep.hideStepHeader && (
              <span>
                {stepLabel}
                {!currentStep.isAuxiliary && totalPrimary > 1 ? ` of ${totalPrimary}` : ''}
              </span>
            )}
          </div>

          {!currentStep.hideCancel && (
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              aria-label="Close wizard"
              className="-mr-1.5 rounded p-1.5 text-foreground/40 transition-colors hover:text-foreground disabled:opacity-40 cursor-pointer"
            >
              <FiX className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Hairline step progress */}
        {showProgress && !currentStep.hideStepHeader && !currentStep.isAuxiliary && totalPrimary > 1 && (
          <div className="mt-4 flex gap-2" aria-hidden="true">
            {primarySteps.map((step, idx) => (
              <span
                key={step.id}
                className={`h-0.5 flex-1 rounded-full transition-colors duration-300 ${
                  idx <= primaryStepIndex ? 'bg-foreground' : 'bg-foreground/15'
                }`}
              />
            ))}
          </div>
        )}

        {/* Optional Banner */}
        {banner && !currentStep.hideStepHeader && (
          <div className="mt-6 flex justify-center">{banner}</div>
        )}

        {/* Step Title & Description */}
        {!currentStep.hideStepHeader && (
          <div className={`${banner ? 'mt-5' : 'mt-8'} mb-8`}>
            <Typography variant="h2" className="text-foreground">
              {currentStep.title}
            </Typography>

            {currentStep.description && (
              <Typography variant="p" className="mt-3 text-foreground/60 leading-relaxed">
                {currentStep.description}
              </Typography>
            )}
          </div>
        )}

        {/* Step Content */}
        <div className="min-w-0">
          {typeof currentStep.content === 'function'
            ? currentStep.content(controls)
            : currentStep.content}
        </div>

        {/* Minimalist Footer */}
        {showFooter && (
          <div className="mt-10 flex items-center justify-between gap-4 border-t border-foreground/10 pt-6">
            <div>
              {!currentStep.hideCancel && (
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="text-xs font-semibold uppercase tracking-wider text-foreground/50 transition-colors hover:text-foreground disabled:opacity-40 cursor-pointer"
                >
                  {currentStep.cancelLabel ?? 'Cancel'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {!currentStep.hideBack && !isFirstStep && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleBack}
                  disabled={isSubmitting}
                >
                  <FiArrowLeft />
                  {currentStep.backLabel ?? 'Back'}
                </Button>
              )}

              {!currentStep.hideNext && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleNext}
                  disabled={isSubmitting || currentStep.disableNext}
                >
                  {currentStep.nextLabel ?? (isLastStep ? 'Finish' : 'Next')}
                  {isLastStep ? <FiCheck /> : <FiArrowRight />}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
