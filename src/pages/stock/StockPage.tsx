import React, { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeftRight, BookmarkPlus, SlidersHorizontal, Download } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { computeAvailableStock, hasPermission } from '../../utils/rules';
import { formatDate, formatDateTime } from '../../utils/format';
import { exportToCSV } from '../../utils/export';
import { StatusBadge, statusToneFor } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { StockCondition, StockMovementType } from '../../types/domain';

export const StockPage: React.FC = () => {
  const location = useLocation();
  const { notify } = useToast();
  const initialTab = location.pathname.includes('reservations')
    ? 'reservations'
    : location.pathname.includes('ledger')
    ? 'ledger'
    : 'matrix';

  const [tab, setTab] = useState<'matrix' | 'reservations' | 'ledger'>(initialTab);
  const [branchFilter, setBranchFilter] = useState('all');
  const [query, setQuery] = useState('');

  // Modals
  const [adjustModal, setAdjustModal] = useState(false);
  const [transferModal, setTransferModal] = useState(false);
  const [reserveModal, setReserveModal] = useState(false);

  const {
    stock,
    catalogue,
    branches,
    reservations,
    stockMovements,
    settings,
    activeRole,
    adjustStock,
    transferStock,
    createReservation,
    releaseReservation,
  } = useBookVerseStore();

  const canAdjust = hasPermission(activeRole, 'stock:adjust');
  const canTransfer = hasPermission(activeRole, 'stock:transfer');
  const canReserve = hasPermission(activeRole, 'stock:reserve');

  const itemMap = useMemo(() => new Map(catalogue.map((c) => [c.id, c])), [catalogue]);
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  // Adjust form state
  const [adjItem, setAdjItem] = useState(catalogue[0]?.id || '');
  const [adjBranch, setAdjBranch] = useState(settings.defaultBranchId);
  const [adjQty, setAdjQty] = useState('0');
  const [adjDamaged, setAdjDamaged] = useState('0');
  const [adjType, setAdjType] = useState<StockMovementType>('cycle_count_adjust');
  const [adjCondition, setAdjCondition] = useState<StockCondition>('good');
  const [adjNote, setAdjNote] = useState('');

  // Transfer form state
  const [trfItem, setTrfItem] = useState(catalogue[0]?.id || '');
  const [trfFrom, setTrfFrom] = useState(branches[0]?.id || '');
  const [trfTo, setTrfTo] = useState(branches[1]?.id || branches[0]?.id || '');
  const [trfQty, setTrfQty] = useState('5');
  const [trfNote, setTrfNote] = useState('');

  // Reserve form state
  const [resItem, setResItem] = useState(catalogue[0]?.id || '');
  const [resBranch, setResBranch] = useState(settings.defaultBranchId);
  const [resQty, setResQty] = useState('5');
  const [resParty, setResParty] = useState('');
  const [resExpiry, setResExpiry] = useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + settings.rules.reservationExpiryDays);
    return dt.toISOString().slice(0, 10);
  });

  const filteredStock = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stock.filter((s) => {
      if (branchFilter !== 'all' && s.branchId !== branchFilter) return false;
      if (!q) return true;
      const itm = itemMap.get(s.itemId);
      return (
        (itm?.title || '').toLowerCase().includes(q) ||
        (itm?.isbnOrSku || '').toLowerCase().includes(q) ||
        s.bin.toLowerCase().includes(q)
      );
    });
  }, [stock, branchFilter, query, itemMap]);

  const filteredReservations = useMemo(
    () =>
      reservations.filter(
        (r) => branchFilter === 'all' || r.branchId === branchFilter
      ),
    [reservations, branchFilter]
  );

  const filteredMovements = useMemo(
    () =>
      stockMovements.filter(
        (m) => branchFilter === 'all' || m.branchId === branchFilter
      ),
    [stockMovements, branchFilter]
  );

  const handleAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    const res = adjustStock({
      itemId: adjItem,
      branchId: adjBranch,
      quantityDelta: Number(adjQty) || 0,
      damagedDelta: Number(adjDamaged) || 0,
      type: adjType,
      condition: adjCondition,
      note: adjNote.trim() || 'Manual stock adjustment',
    });
    if (!res.ok) {
      notify('Adjustment blocked', 'error', res.error);
      return;
    }
    notify('Stock updated & logged', 'success');
    setAdjustModal(false);
    setAdjQty('0');
    setAdjDamaged('0');
    setAdjNote('');
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const res = transferStock({
      itemId: trfItem,
      fromBranchId: trfFrom,
      toBranchId: trfTo,
      quantity: Number(trfQty) || 0,
      note: trfNote.trim() || 'Branch stock transfer',
    });
    if (!res.ok) {
      notify('Transfer blocked', 'error', res.error);
      return;
    }
    notify('Stock transferred atomically', 'success');
    setTransferModal(false);
    setTrfNote('');
  };

  const handleReserve = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resParty.trim()) {
      notify('Enter school or customer name', 'error');
      return;
    }
    const res = createReservation({
      itemId: resItem,
      branchId: resBranch,
      quantity: Number(resQty) || 0,
      schoolOrCustomer: resParty.trim(),
      expiryDate: resExpiry,
    });
    if (!res.ok) {
      notify('Reservation blocked', 'error', res.error);
      return;
    }
    notify('Stock reserved', 'success', `${resQty} units held for ${resParty}`);
    setReserveModal(false);
    setResParty('');
  };

  const handleExportStock = () => {
    exportToCSV(
      filteredStock.map((s) => {
        const itm = itemMap.get(s.itemId);
        return {
          Ref: itm?.refCode,
          ISBN_SKU: itm?.isbnOrSku,
          Title: itm?.title,
          Branch: branchMap.get(s.branchId)?.name,
          Bin: s.bin,
          On_Hand: s.onHand,
          Reserved: s.reserved,
          Damaged: s.damaged,
          Available: computeAvailableStock(s),
          Dispatched: s.dispatched,
          Returned: s.returned,
          Condition: s.condition,
        };
      }),
      'leo-bookverse-stock.csv'
    );
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            Stock &amp; Reservations
          </h1>
          <p className="text-sm text-ink-500 dark:text-ivory-300 mt-0.5">
            Distinguishes recorded on-hand, reserved, damaged, available, dispatched, and returned stock.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleExportStock} className="btn-secondary text-xs py-1.5">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          {canReserve && (
            <button onClick={() => setReserveModal(true)} className="btn-secondary text-xs py-1.5">
              <BookmarkPlus className="h-3.5 w-3.5" /> Reserve Stock
            </button>
          )}
          {canTransfer && (
            <button onClick={() => setTransferModal(true)} className="btn-secondary text-xs py-1.5">
              <ArrowLeftRight className="h-3.5 w-3.5" /> Branch Transfer
            </button>
          )}
          {canAdjust && (
            <button onClick={() => setAdjustModal(true)} className="btn-primary text-xs py-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Adjust / Count
            </button>
          )}
        </div>
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-ivory-300 dark:border-[#2F3A4D] bg-white dark:bg-[#171C26] p-1">
          {[
            { id: 'matrix', label: 'Stock Matrix' },
            { id: 'reservations', label: `Reservations (${reservations.filter((r) => r.status === 'active').length})` },
            { id: 'ledger', label: `Movement Ledger (${stockMovements.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                tab === t.id
                  ? 'bg-plum-600 text-white'
                  : 'text-ink-600 dark:text-ivory-200 hover:bg-ivory-100 dark:hover:bg-[#232B3B]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter title, ISBN, bin…"
            className="input-field py-1.5 text-xs w-48"
          />
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="input-field py-1.5 text-xs w-auto"
          >
            <option value="all">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
      </div>

      {tab === 'matrix' && (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 uppercase tracking-wider text-[10px] border-b border-ivory-200">
                <tr>
                  <th className="text-left px-4 py-3">ISBN / Title</th>
                  <th className="text-left px-3 py-3">Branch / Bin</th>
                  <th className="text-right px-3 py-3">On Hand</th>
                  <th className="text-right px-3 py-3">Reserved</th>
                  <th className="text-right px-3 py-3">Damaged</th>
                  <th className="text-right px-3 py-3">Available</th>
                  <th className="text-right px-3 py-3">Dispatched</th>
                  <th className="text-right px-3 py-3">Returned</th>
                  <th className="text-left px-4 py-3">Condition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                {filteredStock.map((s) => {
                  const itm = itemMap.get(s.itemId);
                  const br = branchMap.get(s.branchId);
                  const avail = computeAvailableStock(s);
                  const low = avail <= s.reorderPoint;
                  return (
                    <tr key={s.id} className="hover:bg-ivory-100/60 dark:hover:bg-[#1D2433]">
                      <td className="px-4 py-3">
                        <Link to={`/catalogue/${s.itemId}`} className="font-semibold text-ink-800 dark:text-ivory-50 hover:text-plum-700 hover:underline">
                          {itm?.title || s.itemId}
                        </Link>
                        <div className="text-[10px] font-mono text-ink-400">{itm?.isbnOrSku}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div>{br?.name}</div>
                        <div className="text-[10px] font-mono text-ink-400">Bin {s.bin}</div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{s.onHand}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-amber-700 font-medium">{s.reserved}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-rose-600">{s.damaged}</td>
                      <td className={`px-3 py-3 text-right tabular-nums font-bold ${low ? 'text-rose-600' : 'text-emerald-700'}`}>
                        {avail}
                        {low && <span className="block text-[9px] font-normal">Reorder ≤{s.reorderPoint}</span>}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink-500">{s.dispatched}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink-500">{s.returned}</td>
                      <td className="px-4 py-3">
                        <StatusBadge label={s.condition} tone={statusToneFor(s.condition)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reservations' && (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 uppercase tracking-wider text-[10px] border-b border-ivory-200">
                <tr>
                  <th className="text-left px-4 py-3">Ref</th>
                  <th className="text-left px-3 py-3">Item</th>
                  <th className="text-left px-3 py-3">School / Customer</th>
                  <th className="text-left px-3 py-3">Branch</th>
                  <th className="text-right px-3 py-3">Qty</th>
                  <th className="text-left px-3 py-3">Expiry</th>
                  <th className="text-left px-3 py-3">Status</th>
                  <th className="text-right px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                {filteredReservations.map((r) => {
                  const overdue = r.status === 'active' && r.expiryDate < today;
                  return (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono font-semibold">{r.refCode}</td>
                      <td className="px-3 py-3">{itemMap.get(r.itemId)?.title || r.itemId}</td>
                      <td className="px-3 py-3">{r.schoolOrCustomer}</td>
                      <td className="px-3 py-3">{branchMap.get(r.branchId)?.code}</td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">{r.quantity}</td>
                      <td className={`px-3 py-3 whitespace-nowrap ${overdue ? 'text-rose-600 font-semibold' : ''}`}>
                        {formatDate(r.expiryDate)} {overdue && '(Overdue)'}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge label={r.status} tone={overdue ? 'danger' : statusToneFor(r.status)} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canReserve && r.status === 'active' && (
                          <button
                            onClick={() => {
                              const res = releaseReservation(r.id);
                              if (res.ok) notify('Reservation released', 'info', `${r.quantity} units returned to available.`);
                            }}
                            className="text-xs font-medium text-plum-600 hover:underline"
                          >
                            Release
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'ledger' && (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 uppercase tracking-wider text-[10px] border-b border-ivory-200">
                <tr>
                  <th className="text-left px-4 py-3">Ref / Timestamp</th>
                  <th className="text-left px-3 py-3">Item</th>
                  <th className="text-left px-3 py-3">Branch</th>
                  <th className="text-left px-3 py-3">Movement Type</th>
                  <th className="text-right px-3 py-3">On-Hand Δ</th>
                  <th className="text-right px-3 py-3">Reserved Δ</th>
                  <th className="text-left px-4 py-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                {filteredMovements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="font-mono font-semibold">{m.refCode}</div>
                      <div className="text-[10px] text-ink-400">{formatDateTime(m.createdAt)}</div>
                    </td>
                    <td className="px-3 py-2.5">{itemMap.get(m.itemId)?.title || m.itemId}</td>
                    <td className="px-3 py-2.5">{branchMap.get(m.branchId)?.code}</td>
                    <td className="px-3 py-2.5"><StatusBadge label={m.type} tone="ink" /></td>
                    <td className={`px-3 py-2.5 text-right font-mono font-bold ${m.quantityDelta > 0 ? 'text-emerald-700' : m.quantityDelta < 0 ? 'text-rose-600' : 'text-ink-400'}`}>
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-amber-700">
                      {m.reservedDelta ? (m.reservedDelta > 0 ? `+${m.reservedDelta}` : m.reservedDelta) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-ink-600 dark:text-ivory-200">
                      {m.referenceLabel && <span className="font-mono text-plum-600 mr-1.5">{m.referenceLabel}</span>}
                      {m.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Adjust Modal */}
      <Modal open={adjustModal} onClose={() => setAdjustModal(false)} title="Cycle Count / Damage Adjustment" size="md">
        <form onSubmit={handleAdjust} className="space-y-4">
          <div>
            <label className="label-text">Edition / SKU</label>
            <select value={adjItem} onChange={(e) => setAdjItem(e.target.value)} className="input-field">
              {catalogue.map((c) => <option key={c.id} value={c.id}>{c.refCode} — {c.title}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Branch</label>
              <select value={adjBranch} onChange={(e) => setAdjBranch(e.target.value)} className="input-field">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Adjustment Type</label>
              <select value={adjType} onChange={(e) => setAdjType(e.target.value as StockMovementType)} className="input-field">
                <option value="cycle_count_adjust">Cycle Count Adjustment</option>
                <option value="damage_writeoff">Damage Write-off</option>
              </select>
            </div>
            <div>
              <label className="label-text">On-Hand Delta (signed)</label>
              <input type="number" value={adjQty} onChange={(e) => setAdjQty(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-text">Damaged Bucket Delta</label>
              <input type="number" value={adjDamaged} onChange={(e) => setAdjDamaged(e.target.value)} className="input-field" />
            </div>
          </div>
          <div>
            <label className="label-text">Condition</label>
            <select value={adjCondition} onChange={(e) => setAdjCondition(e.target.value as StockCondition)} className="input-field">
              <option value="good">Good</option>
              <option value="shelf_worn">Shelf Worn</option>
              <option value="damaged">Damaged</option>
              <option value="quarantine">Quarantine</option>
            </select>
          </div>
          <div>
            <label className="label-text">Reason / Audit Note</label>
            <input required value={adjNote} onChange={(e) => setAdjNote(e.target.value)} placeholder="e.g. Monthly shelf reconciliation" className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdjustModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Post Adjustment</button>
          </div>
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal open={transferModal} onClose={() => setTransferModal(false)} title="Branch Stock Transfer" size="md">
        <form onSubmit={handleTransfer} className="space-y-4">
          <div>
            <label className="label-text">Edition / SKU</label>
            <select value={trfItem} onChange={(e) => setTrfItem(e.target.value)} className="input-field">
              {catalogue.map((c) => <option key={c.id} value={c.id}>{c.refCode} — {c.title}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">From Branch</label>
              <select value={trfFrom} onChange={(e) => setTrfFrom(e.target.value)} className="input-field">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">To Branch</label>
              <select value={trfTo} onChange={(e) => setTrfTo(e.target.value)} className="input-field">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label-text">Quantity to Transfer</label>
            <input type="number" min="1" required value={trfQty} onChange={(e) => setTrfQty(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-text">Note</label>
            <input value={trfNote} onChange={(e) => setTrfNote(e.target.value)} placeholder="e.g. School hub replenishment" className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTransferModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Execute Transfer</button>
          </div>
        </form>
      </Modal>

      {/* Reserve Modal */}
      <Modal open={reserveModal} onClose={() => setReserveModal(false)} title="Reserve Stock" size="md">
        <form onSubmit={handleReserve} className="space-y-4">
          <div>
            <label className="label-text">Edition / SKU</label>
            <select value={resItem} onChange={(e) => setResItem(e.target.value)} className="input-field">
              {catalogue.map((c) => <option key={c.id} value={c.id}>{c.refCode} — {c.title}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Branch</label>
              <select value={resBranch} onChange={(e) => setResBranch(e.target.value)} className="input-field">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Quantity</label>
              <input type="number" min="1" required value={resQty} onChange={(e) => setResQty(e.target.value)} className="input-field" />
            </div>
          </div>
          <div>
            <label className="label-text">School or Customer Name *</label>
            <input required value={resParty} onChange={(e) => setResParty(e.target.value)} placeholder="e.g. Marina Heritage Academy" className="input-field" />
          </div>
          <div>
            <label className="label-text">Expiry Date</label>
            <input type="date" required value={resExpiry} onChange={(e) => setResExpiry(e.target.value)} className="input-field" />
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
