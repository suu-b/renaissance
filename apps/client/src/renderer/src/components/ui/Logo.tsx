import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

const logoVariants = cva(
  'bg-black text-white flex items-center justify-center rounded-md shrink-0 select-none',
  {
    variants: {
      size: {
        sm: 'w-7 h-7 text-[17px]',
        md: 'w-9 h-9 text-[22px]',
        lg: 'w-12 h-12 text-[30px]'
      }
    },
    defaultVariants: {
      size: 'md'
    }
  }
);

type LogoProps = VariantProps<typeof logoVariants> & {
  className?: string;
};

export default function Logo({ size, className }: LogoProps): React.JSX.Element {
  return (
    <div
      role="img"
      aria-label="Renaissance"
      className={`${logoVariants({ size })} ${className ?? ''}`}
    >
      <span className="font-sans font-black leading-none tracking-[-0.04em] pb-0.5 pl-0.5">r.</span>
    </div>
  );
}
