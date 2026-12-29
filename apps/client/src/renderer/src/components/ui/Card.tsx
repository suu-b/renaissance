import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import Typography from './Typography';
import { FiUser } from 'react-icons/fi';
import { DISPLAY_LIMITS, truncateText } from '../../utils/truncate';

const cardVariants = cva('border-t border-foreground/20 transition-colors group', {
  variants: {
    size: {
      xsm: 'py-3 px-4 border-0 text-foreground/80 hover:text-foreground cursor-pointer',
      sm: 'py-5 px-6',
      md: 'py-7 px-8',
      lg: 'py-9 px-10'
    }
  },
  defaultVariants: {
    size: 'md'
  }
});

type CardProps = VariantProps<typeof cardVariants> & {
  title: string;
  subtitle: string;
  button?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  lastUpdatedBy?: string;
  lastUpdatedAt?: string;
};

export default function Card({
  title,
  subtitle,
  button,
  children,
  size,
  className,
  lastUpdatedBy,
  lastUpdatedAt
}: CardProps) {
  const titleVariant = size === 'xsm' ? 'muted' : size === 'lg' ? 'h2' : 'h3';

  const subtitleVariant = size === 'xsm' ? 'small' : 'p';

  const titleMargin = size === 'xsm' ? 'mb-0' : size === 'lg' ? 'mb-3' : 'mb-2';
  const displayTitle = truncateText(title, DISPLAY_LIMITS.projectName);
  const displaySubtitle = truncateText(subtitle, DISPLAY_LIMITS.projectDescription);
  const displayOwner = lastUpdatedBy
    ? truncateText(lastUpdatedBy, DISPLAY_LIMITS.userName)
    : null;

  return (
    <div className={`${cardVariants({ size })} ${className ?? ''}`}>
      <div className="flex justify-between items-start gap-4">
        <div className="flex-1 min-w-0">
          <Typography
            variant={titleVariant}
            className={`${titleMargin} break-words ${size === 'xsm' ? 'group-hover:text-foreground' : ''}`}
            title={displayTitle.truncated ? title : undefined}
          >
            {displayTitle.value}
          </Typography>

          <Typography
            variant={subtitleVariant}
            className={`break-words ${size === 'xsm' ? 'line-clamp-1 group-hover:text-foreground/80' : ''}`}
            title={displaySubtitle.truncated ? subtitle : undefined}
          >
            {displaySubtitle.value}
          </Typography>
        </div>

        {size !== 'xsm' && (lastUpdatedBy || lastUpdatedAt) && (
          <div className="flex items-center gap-2 ml-4 shrink-0">
            <div className="w-6 h-6 rounded-full bg-foreground/10 flex items-center justify-center">
              <FiUser className="text-foreground/50 text-xs" />
            </div>
            <div className="text-right">
              <Typography variant="small" className="text-muted-foreground">
                {displayOwner && (
                  <span
                    className="font-semibold text-foreground/80"
                    title={displayOwner.truncated ? lastUpdatedBy : undefined}
                  >
                    {displayOwner.value}
                  </span>
                )}
                {lastUpdatedBy && lastUpdatedAt && <span className="mx-1">·</span>}
                {lastUpdatedAt && <span className="text-foreground/70">{lastUpdatedAt}</span>}
              </Typography>
            </div>
          </div>
        )}
      </div>

      {button && <div className="mt-5 flex justify-end">{button}</div>}

      {children}
    </div>
  );
}
