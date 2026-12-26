import React from 'react';
import { cn } from '../../utils/format';

type BadgeTone = 'neutral' | 'plum' | 'ink' | 'success' | 'warning' | 'danger' | 'info';

const toneMap: Record<BadgeTone, string> = {
  neutral: 'bg-ivory-200 text-ink-700 border-ivory-300 dark:bg-[#232B3B] dark:text-ivory-200 dark:border-[#344056]',
  plum: 'bg-plum-50 text-plum-700 border-plum-200 dark:bg-plum-900/40 dark:text-plum-200 dark:border-plum-700/60',
  ink: 'bg-ink-50 text-ink-700 border-ink-200 dark:bg-ink-800/60 dark:text-ink-200 dark:border-ink-600',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  warning: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  danger: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  info: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
};

export const StatusBadge: React.FC<{
  label: string;
  tone?: BadgeTone;
  className?: string;
}> = ({ label, tone = 'neutral', className }) => (
  <span
    className={cn(
      'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap capitalize',
      toneMap[tone],
      className
    )}
  >
    {label.replace(/_/g, ' ')}
  </span>
);

export function statusToneFor(status: string): BadgeTone {
  switch (status) {
    case 'active':
    case 'approved':
    case 'received':
    case 'completed':
    case 'good':
    case 'resellable':
      return 'success';
    case 'review':
    case 'ordered':
    case 'partially_received':
    case 'picking':
    case 'ready_pickup':
    case 'pending':
    case 'shelf_worn':
      return 'warning';
    case 'backordered':
    case 'rejected':
    case 'cancelled':
    case 'reversed':
    case 'damaged':
    case 'expired':
    case 'defective':
      return 'danger';
    case 'confirmed':
    case 'dispatched':
    case 'wrong_edition':
      return 'info';
    case 'draft':
    case 'discontinued':
    case 'archived':
    case 'released':
    default:
      return 'neutral';
  }
}
