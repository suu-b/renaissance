import { createPortal } from 'react-dom';
import Button from './Button';
import Typography from './Typography';

type ModalProps = {
  isOpen: boolean;
  title?: string;
  content?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  className?: string;
  contentClassName?: string;
  children?: React.ReactNode;
  maxWidth?: string;
  showDefaultButtons?: boolean;
};

export default function Modal({
  title,
  content,
  onConfirm,
  onCancel,
  isOpen,
  className,
  contentClassName,
  children,
  maxWidth,
  showDefaultButtons = true
}: ModalProps) {
  if (!isOpen) return null;

  const modalContent = (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center pointer-events-auto ${className ?? ''}`}
    >
      <div className="absolute inset-0 bg-foreground/45" onClick={onCancel} />
      <div
        className={`relative transform-gpu bg-background border border-foreground/15 rounded-lg w-full mx-6 shadow-xl transition-[max-width] duration-300 ease-out ${contentClassName ?? 'p-6'} ${maxWidth || 'max-w-md'}`}
      >
        {title && (
          <Typography variant="h3" className="mb-4">
            {title}
          </Typography>
        )}
        {children ? (
          <div className={showDefaultButtons ? 'mb-6' : ''}>{children}</div>
        ) : (
          <Typography variant="p" className="text-muted-foreground mb-6">
            {content}
          </Typography>
        )}
        {showDefaultButtons && (
          <div className="flex justify-end gap-3">
            <Button variant="secondary" size="sm" onClick={onCancel}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={onConfirm}>
              Confirm
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
