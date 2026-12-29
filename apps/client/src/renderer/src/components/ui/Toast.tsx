import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { FiAlertCircle, FiX } from 'react-icons/fi';
import Typography from './Typography';

export type ToastVariant = 'info' | 'alert' | 'error';

const toastVariants = cva(
  'pointer-events-auto flex items-start gap-3 max-w-sm w-full px-5 py-3 rounded-lg shadow-lg transition-all duration-300 ease-out',
  {
    variants: {
      variant: {
        info: 'bg-foreground text-white',
        alert: 'bg-foreground text-white border-2 border-dashed border-white/30',
        error: 'bg-red-50 text-red-950 border border-red-300'
      }
    },
    defaultVariants: {
      variant: 'info'
    }
  }
);

type ToastProps = VariantProps<typeof toastVariants> & {
  message: string;
  isVisible: boolean;
  onClose: () => void;
  durationMs?: number;
  className?: string;
};

export default function Toast({
  variant = 'info',
  message,
  isVisible,
  onClose,
  durationMs,
  className
}: ToastProps) {
  const [shouldRender, setShouldRender] = useState(false);
  const resolvedVariant: ToastVariant = variant ?? 'info';
  const timeoutDuration =
    durationMs ?? (resolvedVariant === 'error' || resolvedVariant === 'alert' ? 5000 : 3000);

  useEffect(() => {
    if (isVisible) {
      setShouldRender(true);
      return undefined;
    }

    const timer = setTimeout(() => {
      setShouldRender(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return undefined;

    const timer = setTimeout(() => {
      onClose();
    }, timeoutDuration);
    return () => clearTimeout(timer);
  }, [isVisible, onClose, timeoutDuration]);

  if (!shouldRender) return null;

  return (
    <div
      role={resolvedVariant === 'error' ? 'alert' : 'status'}
      className={`${toastVariants({ variant: resolvedVariant })} ${className ?? ''} ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
      }`}
    >
      {resolvedVariant === 'error' && (
        <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
      )}

      <Typography
        variant="muted"
        className={`flex-1 ${resolvedVariant === 'error' ? 'text-red-950' : 'text-white'}`}
      >
        {message}
      </Typography>

      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="mt-0.5 shrink-0 rounded p-0.5 opacity-60 transition-opacity hover:opacity-100 cursor-pointer"
      >
        <FiX className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

type ToastEntry = {
  id: number;
  message: string;
  variant: ToastVariant;
  isVisible: boolean;
};

type ToastHelpers = {
  info: (message: string) => void;
  alert: (message: string) => void;
  error: (message: string) => void;
};

type ToastContextType = {
  showToast: (message: string, variant?: ToastVariant) => void;
  toast: ToastHelpers;
};

const ToastContext = React.createContext<ToastContextType | undefined>(undefined);

let nextToastId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof el.showPopover !== 'function') return;

    if (toasts.length > 0 && !el.matches(':popover-open')) {
      el.showPopover();
    }
  }, [toasts.length]);

  const showToast = useCallback((message: string, variant: ToastVariant = 'info') => {
    const id = nextToastId++;
    setToasts((prev) => [...prev.slice(-4), { id, message, variant, isVisible: true }]);
  }, []);

  const handleClose = useCallback((id: number) => {
    setToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isVisible: false } : item))
    );
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 320);
  }, []);

  const toast = useMemo<ToastHelpers>(
    () => ({
      info: (message: string) => showToast(message, 'info'),
      alert: (message: string) => showToast(message, 'alert'),
      error: (message: string) => showToast(message, 'error')
    }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, toast }}>
      {children}
      {toasts.length > 0 && (
        <div
          ref={containerRef}
          popover="manual"
          aria-live="polite"
          className="pointer-events-none fixed inset-auto bottom-8 right-8 m-0 border-0 bg-transparent p-0 overflow-visible z-[100] flex flex-col items-end gap-2.5"
        >
          {toasts.map((item) => (
            <Toast
              key={item.id}
              message={item.message}
              variant={item.variant}
              isVisible={item.isVisible}
              onClose={() => handleClose(item.id)}
            />
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = React.useContext(ToastContext);
  if (context === undefined) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
