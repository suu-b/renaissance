import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

const inputVariants = cva(
  'bg-transparent border border-border rounded-lg font-sans text-sm px-4 py-3 transition-[border-color,box-shadow] duration-200 ease-out focus:outline-none placeholder:text-muted placeholder:opacity-60',
  {
    variants: {
      variant: {
        default: 'focus:border-primary focus:shadow-[0_0_0_3px_rgba(155,205,237,0.2)]',
        error: 'focus:border-destructive focus:shadow-[0_0_0_3px_rgba(239,68,68,0.2)]'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
);

type InputProps = VariantProps<typeof inputVariants> & {
  ref?: React.Ref<HTMLInputElement>;
  type?: string;
  id?: string;
  name?: string;
  value?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  'aria-label'?: string;
  className?: string;
};

export default function Input({
  ref,
  type = 'text',
  id,
  name,
  value,
  placeholder,
  required = false,
  disabled = false,
  autoFocus = false,
  onChange,
  onKeyDown,
  'aria-label': ariaLabel,
  variant,
  className
}: InputProps): React.JSX.Element {
  return (
    <input
      ref={ref}
      type={type}
      id={id}
      name={name}
      value={value}
      placeholder={placeholder}
      required={required}
      disabled={disabled}
      autoFocus={autoFocus}
      onChange={onChange}
      onKeyDown={onKeyDown}
      aria-label={ariaLabel}
      className={`${inputVariants({ variant })} ${className ?? ''}`}
    />
  );
}
