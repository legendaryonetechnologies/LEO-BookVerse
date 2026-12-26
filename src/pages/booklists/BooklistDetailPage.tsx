import React, { useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  CheckCircle2,
  XCircle,
  Printer,
  BookmarkPlus,
  ShoppingBag,
  History,
} from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { computeBundleAvailability, hasPermission } from '../../utils/rules';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { StatusBadge, statusToneFor } from '../../components/ui/StatusBadge';
import { EmptyState, PrintHeader } from '../../components/ui/Common';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export const BooklistDetailPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  const {
    booklists,
    schools,
    catalogue,
    stock,
    branches,
    settings,
    activeRole,
    setBooklistStatus,
    reserveForBooklist,
  } = useBookVerseStore();

  const [branchFilter, setBranchFilter] = useState('all');
  const [reserveModal, setReserveModal] = useState(false);
  const [reserveBranch, setReserveBranch] = useState(settings.defaultBranchId);
  const [reserveQty, setReserveQty] = useState('10');
  const [reserveExpiry, setReserveExpiry] = useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + settings.rules.reservationExpiryDays);
    return dt.toISOString().slice(0, 10);
  });

  const bl = booklists.find((b) => b.id === id);
  const av = useMemo(
    () =>
      bl ? computeBundleAvailability(bl.components, catalogue, stock, branchFilter) : null,
    [bl, catalogue, stock, branchFilter]
  );

  if (!bl || !av) {
    return (
      <div className="card-surface">
        <EmptyState title="Booklist not found" description="Return to booklists to pick a valid record." action={<Link to="/booklists" className="btn-secondary">Back</Link>} />
      </div>
    );
  }

  const school = schools.find((s) => s.id === bl.schoolId);
  const canApprove = hasPermission(activeRole, 'booklists:approve');
  const canWrite = hasPermission(activeRole, 'booklists:write');
  const canReserve = hasPermission(activeRole, 'stock:reserve');

  const handleReserve = (e: React.FormEvent) => {
    e.preventDefault();
    const res = reserveForBooklist(bl.id, reserveBranch, Math.max(1, Number(reserveQty) || 1), reserveExpiry);
    if (!res.ok) {
      notify('Reservation blocked', 'error', res.error);
      return;
    }
    notify('Stock reserved for bundle', 'success', `${res.data?.reservedLines} component line(s) held.`);
    setReserveModal(false);
  };

  return (
    <div className="space-y-5 print-surface">
      <PrintHeader docTitle="School Booklist Sheet" docRef={`${bl.refCode} (v${bl.version})`} profile={settings.businessProfile} />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <Link to="/booklists" className="btn-secondary p-2">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-ink-400">{bl.refCode} · v{bl.version}</span>
              <StatusBadge label={bl.status} tone={statusToneFor(bl.status)} />
            </div>
            <h1 className="text-xl font-serif font-bold text-ink-800 dark:text-ivory-50">{bl.title}</h1>
            <p className="text-xs text-ink-500">{school?.alias} · {bl.academicYear} · {bl.className}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => window.print()} className="btn-secondary text-xs py-1.5">
            <Printer className="h-3.5 w-3.5" /> Print Sheet
          </button>
          {canApprove && bl.status === 'review' && (
            <>
              <button
                onClick={() => {
                  setBooklistStatus(bl.id, 'approved');
                  notify('Booklist approved', 'success');
                }}
                className="btn-ink text-xs py-1.5"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
              </button>
              <button
                onClick={() => {
                  setBooklistStatus(bl.id, 'rejected');
                  notify('Booklist rejected', 'info');
                }}
                className="btn-danger text-xs py-1.5"
              >
                <XCircle className="h-3.5 w-3.5" /> Reject
              </button>
            </>
          )}
          {canReserve && (
            <button onClick={() => setReserveModal(true)} className="btn-secondary text-xs py-1.5">
              <BookmarkPlus className="h-3.5 w-3.5" /> Reserve Stock
            </button>
          )}
          <button
            onClick={() => navigate(`/orders/new?booklistId=${bl.id}`)}
            className="btn-primary text-xs py-1.5"
          >
            <ShoppingBag className="h-3.5 w-3.5" /> Create School Order
          </button>
          {canWrite && (
            <Link to={`/booklists/${bl.id}/edit`} className="btn-secondary text-xs py-1.5">
              <Edit3 className="h-3.5 w-3.5" /> Edit / New Ver
            </Link>
          )}
        </div>
      </div>

      {/* Availability Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4">
          <div className="text-[11px] uppercase text-ink-400">Bundle Price</div>
          <div className="text-xl font-bold mt-1">{formatCurrency(bl.bundlePrice)}</div>
          <div className="text-[11px] text-ink-500">MRP Sum: {formatCurrency(av.totalCatalogValue)}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] uppercase text-ink-400">Complete Bundles Ready</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">{av.maxCompleteBundles}</div>
          <div className="text-[11px] text-ink-500">All components in stock</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] uppercase text-ink-400">Mandatory-Only Ready</div>
          <div className="text-xl font-bold text-plum-700 mt-1">{av.maxMandatoryBundles}</div>
          <div className="text-[11px] text-ink-500">Optional items skipped</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] uppercase text-ink-400">Fulfilment Rule</div>
          <div className="text-sm font-semibold mt-1">
            {bl.allowPartialFulfilment ? 'Partial Allowed' : 'Full Bundle Required'}
          </div>
          <div className="text-[11px] text-ink-500 truncate">
            Bottleneck: {av.bottleneckTitles[0] || 'None'}
          </div>
        </div>
      </div>

      {/* Component Availability Table */}
      <div className="card-surface overflow-hidden">
        <div className="px-5 py-3.5 border-b border-ivory-200 dark:border-[#242D3E] flex items-center justify-between">
          <h2 className="text-sm font-semibold font-serif">Component Availability Breakdown</h2>
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="input-field w-auto py-1 text-xs no-print"
          >
            <option value="all">All Branches Combined</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 border-b border-ivory-200">
              <tr>
                <th className="text-left px-4 py-2.5">Book / SKU</th>
                <th className="text-center px-3 py-2.5">Flag</th>
                <th className="text-right px-3 py-2.5">Qty / Bundle</th>
                <th className="text-right px-3 py-2.5">Available</th>
                <th className="text-right px-3 py-2.5">Max Bundles</th>
                <th className="text-right px-4 py-2.5">Unit Snapshot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
              {av.components.map((row) => (
                <tr key={row.component.itemId}>
                  <td className="px-4 py-3">
                    <Link to={`/catalogue/${row.component.itemId}`} className="font-semibold hover:text-plum-700 hover:underline">
                      {row.item?.title || row.component.itemId}
                    </Link>
                    <div className="text-[10px] font-mono text-ink-400">
                      {row.item?.isbnOrSku} · {row.item?.edition}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <StatusBadge
                      label={row.component.mandatory ? 'Mandatory' : 'Optional'}
                      tone={row.component.mandatory ? 'plum' : 'neutral'}
                    />
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{row.component.quantity}</td>
                  <td className={`px-3 py-3 text-right tabular-nums font-semibold ${row.shortfallForOne > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                    {row.available}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums font-bold">{row.maxBundlesForComponent}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(row.component.unitPriceSnapshot)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Revision History */}
      <div className="card-surface p-5">
        <h2 className="text-sm font-semibold font-serif flex items-center gap-2 mb-3">
          <History className="h-4 w-4 text-plum-600" /> Revision History ({bl.revisions.length})
        </h2>
        <div className="space-y-2.5">
          {[...bl.revisions].reverse().map((rev) => (
            <div key={rev.version} className="p-3 rounded-lg border border-ivory-200 dark:border-[#242D3E] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-mono font-bold text-plum-700 mr-2">v{rev.version}</span>
                <span className="font-medium text-ink-800 dark:text-ivory-100">{rev.summary}</span>
                <div className="text-[11px] text-ink-400 mt-0.5">
                  {rev.components.length} components · {formatCurrency(rev.bundlePrice)} · Saved {formatDateTime(rev.savedAt)}
                </div>
              </div>
              <StatusBadge label={rev.savedByRole.replace('_', ' ')} tone="ink" />
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={reserveModal}
        onClose={() => setReserveModal(false)}
        title="Reserve Stock for Bundle"
        subtitle={`Holds available units for ${bl.refCode}. If partial fulfilment is allowed, short items reserve up to available stock.`}
        size="sm"
      >
        <form onSubmit={handleReserve} className="space-y-4">
          <div>
            <label className="label-text">Branch</label>
            <select value={reserveBranch} onChange={(e) => setReserveBranch(e.target.value)} className="input-field">
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Bundle Quantity</label>
            <input type="number" min="1" required value={reserveQty} onChange={(e) => setReserveQty(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-text">Reservation Expiry Date</label>
            <input type="date" required value={reserveExpiry} onChange={(e) => setReserveExpiry(e.target.value)} className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReserveModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Hold Stock</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
