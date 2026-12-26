import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Download } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { computeBundleAvailability, hasPermission } from '../../utils/rules';
import { formatCurrency, formatDate } from '../../utils/format';
import { exportToCSV } from '../../utils/export';
import { StatusBadge, statusToneFor } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/Common';

export const BooklistsPage: React.FC = () => {
  const { booklists, schools, catalogue, stock, activeRole } = useBookVerseStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [schoolFilter, setSchoolFilter] = useState('all');

  const canWrite = hasPermission(activeRole, 'booklists:write');
  const schoolMap = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return booklists.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (schoolFilter !== 'all' && b.schoolId !== schoolFilter) return false;
      if (!q) return true;
      const schoolName = schoolMap.get(b.schoolId)?.alias || '';
      return (
        b.title.toLowerCase().includes(q) ||
        b.refCode.toLowerCase().includes(q) ||
        b.className.toLowerCase().includes(q) ||
        schoolName.toLowerCase().includes(q)
      );
    });
  }, [booklists, statusFilter, schoolFilter, query, schoolMap]);

  const handleExport = () => {
    exportToCSV(
      filtered.map((b) => {
        const av = computeBundleAvailability(b.components, catalogue, stock);
        return {
          Ref: b.refCode,
          School: schoolMap.get(b.schoolId)?.alias || b.schoolId,
          Year: b.academicYear,
          Class: b.className,
          Subject: b.subject,
          Version: `v${b.version}`,
          Components: b.components.length,
          Bundle_Price: b.bundlePrice,
          Complete_Bundles_Avail: av.maxCompleteBundles,
          Status: b.status,
        };
      }),
      'leo-bookverse-booklists.csv'
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            School Booklists &amp; Bundles
          </h1>
          <p className="text-sm text-ink-500 dark:text-ivory-300 mt-0.5">
            Versioned class bundles with live component availability and partial fulfilment controls
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExport} className="btn-secondary text-xs py-1.5">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          {canWrite && (
            <Link to="/booklists/new" className="btn-primary text-xs py-1.5">
              <Plus className="h-3.5 w-3.5" /> Build Booklist
            </Link>
          )}
        </div>
      </div>

      <div className="card-surface p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search school, class, ref code…"
            className="input-field pl-9 py-1.5 text-xs"
          />
        </div>
        <select value={schoolFilter} onChange={(e) => setSchoolFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
          <option value="all">All Schools</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>{s.alias}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="review">In Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card-surface">
          <EmptyState title="No booklists found" description="Create a new school booklist bundle to begin tracking availability." />
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-ivory-50 dark:bg-[#131822] text-[11px] uppercase tracking-wider text-ink-500 border-b border-ivory-200 dark:border-[#242D3E]">
                <tr>
                  <th className="text-left px-4 py-3">Ref / Ver</th>
                  <th className="text-left px-4 py-3">School &amp; Bundle</th>
                  <th className="text-left px-4 py-3">Year / Class</th>
                  <th className="text-center px-3 py-3">Items</th>
                  <th className="text-right px-4 py-3">Bundle Price</th>
                  <th className="text-right px-4 py-3">Avail Bundles</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                {filtered.map((bl) => {
                  const school = schoolMap.get(bl.schoolId);
                  const av = computeBundleAvailability(bl.components, catalogue, stock);
                  return (
                    <tr key={bl.id} className="hover:bg-ivory-100/60 dark:hover:bg-[#1D2433]">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold">{bl.refCode}</div>
                        <div className="text-[10px] text-plum-600 font-semibold">v{bl.version}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/booklists/${bl.id}`} className="text-xs font-semibold text-ink-800 dark:text-ivory-50 hover:text-plum-700 hover:underline">
                          {bl.title}
                        </Link>
                        <div className="text-[11px] text-ink-500">{school?.alias}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div>{bl.className} · {bl.subject}</div>
                        <div className="text-[10px] text-ink-400">{bl.academicYear}</div>
                      </td>
                      <td className="px-3 py-3 text-center text-xs tabular-nums">
                        {bl.components.length}
                        {bl.allowPartialFulfilment && (
                          <div className="text-[10px] text-emerald-700">partial ok</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-bold tabular-nums">
                        {formatCurrency(bl.bundlePrice)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums">
                        <span className="font-bold text-ink-800 dark:text-ivory-50">{av.maxCompleteBundles}</span>
                        <span className="text-[10px] text-ink-400 block">{av.maxMandatoryBundles} mandatory</span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge label={bl.status} tone={statusToneFor(bl.status)} />
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-500 whitespace-nowrap">
                        {formatDate(bl.updatedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
