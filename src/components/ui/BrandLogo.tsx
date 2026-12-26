import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { cn } from '../../utils/format';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className }) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div className={cn('flex items-center gap-2.5 min-w-0', className)}>
      <div className="h-9 w-9 rounded-lg bg-white border border-ivory-300 dark:border-ink-600 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
        {!imgError ? (
          <img
            src="/logo.png"
            alt="Legendary One"
            className="h-8 w-8 object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          <BookOpen className="h-5 w-5 text-plum-600" />
        )}
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="font-serif font-bold text-[15px] tracking-tight text-ink-800 dark:text-ivory-50 truncate">
            LEO BookVerse
          </div>
          <div className="text-[10px] font-medium uppercase tracking-wider text-plum-600 dark:text-plum-300 truncate">
            Bookstore &amp; School Supply
          </div>
        </div>
      )}
    </div>
  );
};
