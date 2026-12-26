import React from 'react';
import { PackageOpen } from 'lucide-react';
import { cn } from '../../utils/format';
import { CatalogueItem } from '../../types/domain';

export const BookCoverThumb: React.FC<{
  item: Pick<CatalogueItem, 'title' | 'coverColor' | 'coverPreview' | 'edition' | 'kind'>;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ item, size = 'md', className }) => {
  const dims =
    size === 'sm'
      ? 'w-10 h-13 text-[7px]'
      : size === 'lg'
      ? 'w-28 h-36 text-[11px]'
      : 'w-14 h-[72px] text-[8px]';

  if (item.coverPreview) {
    return (
      <img
        src={item.coverPreview}
        alt={item.title}
        className={cn(
          'object-cover rounded-md border border-ivory-300 dark:border-ink-600 shadow-sm shrink-0',
          dims,
          className
        )}
      />
    );
  }

  return (
    <div
      style={{ backgroundColor: item.coverColor || '#1C3144' }}
      className={cn(
        'relative rounded-md overflow-hidden shadow-sm shrink-0 flex flex-col justify-between p-1.5 text-ivory-50 select-none border border-black/15',
        dims,
        className
      )}
    >
      {/* Book spine accent */}
      <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-black/20" />
      <div className="pl-1 font-serif font-semibold leading-tight line-clamp-3">
        {item.title}
      </div>
      <div className="pl-1 opacity-80 truncate uppercase tracking-wider text-[0.85em]">
        {item.kind === 'stationery' ? 'Stationery' : item.edition}
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
    <div className="h-12 w-12 rounded-2xl bg-ivory-200 dark:bg-[#222B3B] flex items-center justify-center mb-3 text-plum-600 dark:text-plum-300">
      <PackageOpen className="h-6 w-6" />
    </div>
    <h3 className="text-sm font-semibold text-ink-800 dark:text-ivory-100">{title}</h3>
    <p className="text-xs text-ink-500 dark:text-ivory-300 mt-1 max-w-sm">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const PrintHeader: React.FC<{
  docTitle: string;
  docRef?: string;
  profile: {
    companyName: string;
    tagline: string;
    address: string;
    cityState: string;
    phone: string;
    email: string;
    gstinDemo: string;
  };
}> = ({ docTitle, docRef, profile }) => (
  <div className="hidden print:flex items-start justify-between border-b-2 border-ink-800 pb-4 mb-5">
    <div className="flex items-center gap-3">
      <img src="/logo.png" alt="Legendary One" className="h-12 w-12 object-contain" />
      <div>
        <div className="text-xl font-serif font-bold text-ink-900">{profile.companyName}</div>
        <div className="text-xs text-plum-700 font-medium">{profile.tagline}</div>
        <div className="text-[11px] text-gray-600 mt-0.5">
          {profile.address}, {profile.cityState} | {profile.phone} | {profile.email}
        </div>
        <div className="text-[10px] text-gray-500">GSTIN: {profile.gstinDemo}</div>
      </div>
    </div>
    <div className="text-right">
      <div className="text-sm font-bold uppercase tracking-wider text-ink-900">{docTitle}</div>
      {docRef && <div className="text-xs font-mono text-gray-700 mt-0.5">{docRef}</div>}
      <div className="text-[10px] text-gray-500 mt-1">Powered by Legendary One</div>
    </div>
  </div>
);
