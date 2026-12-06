import React from 'react';
import { cva } from 'class-variance-authority';
import { usePreferences } from '../../context/PreferencesContext';
import type { ContentAlignment } from '../../types/preferences';

const pageVariants = cva(
  'max-w-full overflow-x-hidden transition-[margin-left,width,max-width] duration-300 ease-in-out',
  {
    variants: {
      variant: {
        default: 'px-8 py-10 min-h-[calc(100vh-64px)]',
        center: 'flex items-center justify-center h-[calc(100vh-64px)]',
        compact: 'px-10 lg:px-14 xl:px-16 py-12 min-h-[calc(100vh-64px)] w-full lg:w-1/2'
      },
      align: {
        left: 'lg:ml-0',
        center: 'lg:ml-[25%]',
        right: 'lg:ml-[50%]'
      }
    },
    defaultVariants: {
      variant: 'compact',
      align: 'center'
    }
  }
);

type PageProps = {
  variant?: 'default' | 'center' | 'compact';
  align?: ContentAlignment;
  children: React.ReactNode;
  className?: string;
};

export default function Page({
  variant = 'compact',
  align,
  children,
  className
}: PageProps): React.JSX.Element {
  const { contentAlignment } = usePreferences();
  const effectiveAlign = variant === 'center' ? undefined : (align ?? contentAlignment);

  return (
    <main className={`${pageVariants({ variant, align: effectiveAlign })} ${className ?? ''}`}>
      {children}
    </main>
  );
}
