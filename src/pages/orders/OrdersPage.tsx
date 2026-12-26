import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Store, Download } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { formatCurrency, formatDate } from '../../utils/format';
import { exportToCSV } from '../../utils/export';
import { StatusBadge, statusToneFor } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { OrderStatus } from '../../types/domain';

const KANBAN_COLS: Array<{ id: OrderStatus; label: string }> = [
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'picking', label: 'Picking' },
  { id: 'ready_pickup', label: 'Ready for Pickup' },
  { id: 'completed', label: 'Completed' },
];

export const OrdersPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { notify } = useToast();
  const { orders, branches, transitionOrderStatus } = useBookVerseStore();

  const [view, setView] = useState<'table' | 'queue'>('table');
  const [typeFilter, setTypeFilter] = useState(searchParams.get('type') || 'all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const brMap = useMemo(() => new Map(branches.map((b) => [b.id, b.code])), [branches]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (typeFilter !== 'all' && o.type !== typeFilter) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.refCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.invoiceCode || '').toLowerCase().includes(q)
      );
    });
  }, [orders, typeFilter, statusFilter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            Counter &amp; School Orders
          </h1>
          <p className="text-sm text-ink-500 dark:text-ivory-300 mt-0.5">
            Fast counter POS, grouped school bundle orders, balances, and pickup queue.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              exportToCSV(
                filtered.map((o) => ({
                  Order: o.refCode,
                  Invoice: o.invoiceCode,
                  Type: o.type,
                  Customer: o.customerName,
                  Branch: brMap.get(o.branchId),
                  Total_INR: o.grandTotal,
                  Paid_INR: o.paidTotal,
                  Due_INR: o.dueAmount,
                  Status: o.status,
                })),
                'leo-bookverse-orders.csv'
              )
            }
            className="btn-secondary text-xs py-1.5"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <Link to="/orders/pos" className="btn-ink text-xs py-1.5">
            <Store className="h-3.5 w-3.5" /> Counter POS
          </Link>
          <Link to="/orders/new" className="btn-primary text-xs py-1.5">
            <Plus className="h-3.5 w-3.5" /> New School Order
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-ivory-300 dark:border-[#2F3A4D] bg-white dark:bg-[#171C26] p-1">
          <button
            onClick={() => setView('table')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${view === 'table' ? 'bg-plum-600 text-white' : 'text-ink-600 dark:text-ivory-200'}`}
          >
            Orders Ledger ({filtered.length})
          </button>
          <button
            onClick={() => setView('queue')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${view === 'queue' ? 'bg-plum-600 text-white' : 'text-ink-600 dark:text-ivory-200'}`}
          >
            Pickup Queue Board
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order, invoice, school…"
            className="input-field py-1.5 text-xs w-48"
          />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
            <option value="all">All Types</option>
            <option value="school_order">School Orders</option>
            <option value="counter_pos">Counter POS</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="confirmed">Confirmed</option>
            <option value="picking">Picking</option>
            <option value="ready_pickup">Ready Pickup</option>
            <option value="dispatched">Dispatched</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="reversed">Reversed</option>
          </select>
        </div>
      </div>

      {view === 'table' ? (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 uppercase tracking-wider text-[10px] border-b border-ivory-200">
                <tr>
                  <th className="text-left px-4 py-3">Order / Invoice</th>
                  <th className="text-left px-3 py-3">Customer / School</th>
                  <th className="text-left px-3 py-3">Type / Mode</th>
                  <th className="text-right px-3 py-3">Grand Total</th>
                  <th className="text-right px-3 py-3">Paid</th>
                  <th className="text-right px-3 py-3">Due</th>
                  <th className="text-left px-3 py-3">Status</th>
                  <th className="text-left px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-ivory-100/60 dark:hover:bg-[#1D2433]">
                    <td className="px-4 py-3">
                      <Link to={`/orders/${o.id}`} className="font-mono font-bold text-plum-700 hover:underline">
                        {o.refCode}
                      </Link>
                      <div className="text-[10px] font-mono text-ink-400">{o.invoiceCode}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-ink-800 dark:text-ivory-100">{o.customerName}</div>
                      {o.bundleQty ? (
                        <div className="text-[10px] text-plum-600">{o.bundleQty} bundle(s)</div>
                      ) : (
                        <div className="text-[10px] text-ink-400">{o.lines.length} line(s)</div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="capitalize">{o.type.replace('_', ' ')}</div>
                      <div className="text-[10px] text-ink-400 capitalize">{o.fulfilmentMode} · {brMap.get(o.branchId)}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums">{formatCurrency(o.grandTotal)}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-emerald-700">{formatCurrency(o.paidTotal)}</td>
                    <td className={`px-3 py-3 text-right tabular-nums font-semibold ${o.dueAmount > 0 ? 'text-rose-600' : 'text-ink-400'}`}>
                      {formatCurrency(o.dueAmount)}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge label={o.status} tone={statusToneFor(o.status)} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-500">{formatDate(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {KANBAN_COLS.map((col) => {
            const colOrders = orders.filter((o) => o.status === col.id);
            return (
              <div key={col.id} className="card-surface p-3.5 bg-ivory-50/70 dark:bg-[#141A24] space-y-3">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-600 dark:text-ivory-200">
                    {col.label}
                  </span>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-ivory-200 dark:bg-[#242E40]">
                    {colOrders.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colOrders.map((o) => (
                    <div key={o.id} className="bg-white dark:bg-[#1A2130] border border-ivory-300 dark:border-[#2A3447] rounded-lg p-3 space-y-2 shadow-sm">
                      <div className="flex items-center justify-between">
                        <Link to={`/orders/${o.id}`} className="font-mono text-xs font-bold text-plum-700 hover:underline">
                          {o.refCode}
                        </Link>
                        <span className="text-[10px] text-ink-400">{brMap.get(o.branchId)}</span>
                      </div>
                      <div className="text-xs font-medium truncate">{o.customerName}</div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold tabular-nums">{formatCurrency(o.grandTotal)}</span>
                        {o.dueAmount > 0 && <span className="text-rose-600">Due {formatCurrency(o.dueAmount)}</span>}
                      </div>
                      {col.id !== 'completed' && (
                        <button
                          onClick={() => {
                            const next: OrderStatus =
                              col.id === 'confirmed'
                                ? 'picking'
                                : col.id === 'picking'
                                ? 'ready_pickup'
                                : 'completed';
                            const res = transitionOrderStatus(o.id, next);
                            if (res.ok) notify(`Moved to ${next.replace('_', ' ')}`, 'success', o.refCode);
                          }}
                          className="w-full py-1 text-[11px] font-medium rounded border border-plum-200 text-plum-700 hover:bg-plum-50"
                        >
                          Advance Stage →
                        </button>
                      )}
                    </div>
                  ))}
                  {colOrders.length === 0 && (
                    <div className="text-[11px] text-ink-400 text-center py-6 border border-dashed border-ivory-300 rounded-lg">
                      Empty queue
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
