import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FiCheck } from 'react-icons/fi';
import Typography from './Typography';

type DropdownRenderProps = {
  isOpen: boolean;
  toggle: () => void;
  close: () => void;
};

type DropdownProps = {
  trigger: React.ReactNode | ((props: DropdownRenderProps) => React.ReactNode);
  children: React.ReactNode | ((props: { close: () => void }) => React.ReactNode);
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  align?: 'left' | 'right';
  className?: string;
  panelClassName?: string;
};

/**
 * Minimalist popover dropdown with click-outside and Escape dismissal.
 */
export default function Dropdown({
  trigger,
  children,
  isOpen: controlledIsOpen,
  onOpenChange,
  align = 'left',
  className,
  panelClassName
}: DropdownProps): React.JSX.Element {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const isControlled = controlledIsOpen !== undefined;
  const isOpen = isControlled ? controlledIsOpen : uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange]
  );

  const close = useCallback(() => setOpen(false), [setOpen]);
  const toggle = useCallback(() => setOpen(!isOpen), [isOpen, setOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent): void => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        close();
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        close();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, close]);

  return (
    <div ref={containerRef} className={`relative inline-block ${className ?? ''}`}>
      {typeof trigger === 'function' ? trigger({ isOpen, toggle, close }) : trigger}

      {isOpen && (
        <div
          role="menu"
          className={`absolute top-full mt-1.5 z-50 rounded-md border border-foreground/15 bg-background shadow-md ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${panelClassName ?? 'w-56 p-1'}`}
        >
          {typeof children === 'function' ? children({ close }) : children}
        </div>
      )}
    </div>
  );
}

type DropdownLabelProps = {
  children: React.ReactNode;
  className?: string;
};

export function DropdownLabel({ children, className }: DropdownLabelProps): React.JSX.Element {
  return (
    <div
      className={`px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-foreground/45 select-none ${className ?? ''}`}
    >
      {children}
    </div>
  );
}

type DropdownItemProps = {
  children: React.ReactNode;
  icon?: React.ReactNode;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
};

export function DropdownItem({
  children,
  icon,
  selected = false,
  disabled = false,
  onClick,
  className
}: DropdownItemProps): React.JSX.Element {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        selected
          ? 'bg-foreground/8 text-foreground'
          : 'text-foreground/75 hover:bg-foreground/5 hover:text-foreground'
      } ${className ?? ''}`}
    >
      {icon && <span className="shrink-0 text-foreground/60">{icon}</span>}
      <Typography
        variant="p"
        as="span"
        className={`flex-1 truncate text-sm ${selected ? 'font-medium text-foreground' : ''}`}
      >
        {children}
      </Typography>
      {selected && <FiCheck className="w-4 h-4 shrink-0 text-foreground" />}
    </button>
  );
}
