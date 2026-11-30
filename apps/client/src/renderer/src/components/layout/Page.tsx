import { cva, type VariantProps } from 'class-variance-authority';
import Footer from '../common/Footer';

const pageVariants = cva(
  'max-w-full overflow-x-hidden transition-[width,max-width] duration-300 ease-in-out',
  {
    variants: {
      variant: {
        default: 'px-8 py-10 min-h-[calc(100vh-64px)]',
        center: 'flex items-center justify-center h-[calc(100vh-64px)]',
        compact: 'px-8 py-10 min-h-[calc(100vh-64px)] w-[50vw] mx-auto',
        wide: 'px-8 py-10 min-h-[calc(100vh-64px)] w-[85vw] mx-auto'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
);

type PageProps = VariantProps<typeof pageVariants> & {
  children: React.ReactNode;
  className?: string;
};

export default function Page({ variant, children, className }: PageProps) {
  return (
    <>
      <main className={`${pageVariants({ variant })} ${className ?? ''}`}>{children}</main>
      {variant !== 'center' && <Footer />}
    </>
  );
}
