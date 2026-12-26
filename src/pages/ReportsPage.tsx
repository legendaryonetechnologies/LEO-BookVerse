import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useBookVerseStore } from '../store/useBookVerseStore';
import { computeAvailableStock } from '../utils/rules';
import { formatCurrency } from '../utils/format';
import { exportToCSV, exportToExcel } from '../utils/export';
import { PrintHeader } from '../components/ui/Common';
import { useToast } from '../components/ui/Toast';

export const ReportsPage: React.FC = () => {
  const { notify } = useToast();
  const {
    orders,
    stock,
    catalogue,
    branches,
    publishers,
    purchaseOrders,
    returns,
    settings,
  } = useBookVerseStore();

  const [reportTab, setReportTab] = useState<'sales' | 'valuation' | 'dues' | 'returns'>('sales');
  const [branchFilter, setBranchFilter] = useState('all');

  const salesSummary = useMemo(() => {
    const filtered = orders.filter(
      (o) =>
        (branchFilter === 'all' || o.branchId === branchFilter) &&
        !['cancelled', 'reversed'].includes(o.status)
    );
    const gross = filtered.reduce((s, o) => s + o.subtotal, 0);
    const discount = filtered.reduce((s, o) => s + o.discountTotal, 0);
    const tax = filtered.reduce((s, o) => s + o.taxTotal, 0);
    const net = filtered.reduce((s, o) => s + o.grandTotal, 0);
    const collected = filtered.reduce((s, o) => s + o.paidTotal, 0);
    const due = filtered.reduce((s, o) => s + o.dueAmount, 0);
    const chart = branches.map((b) => {
      const bOrds = filtered.filter((o) => o.branchId === b.id);
      return {
        name: b.code,
        Sales: Math.round(bOrds.reduce((s, o) => s + o.grandTotal, 0)),
        Collected: Math.round(bOrds.reduce((s, o) => s + o.paidTotal, 0)),
      };
    });
    return { filtered, gross, discount, tax, net, collected, due, chart };
  }, [orders, branches, branchFilter]);

  const valuationRows = useMemo(() => {
    const itemMap = new Map(catalogue.map((c) => [c.id, c]));
    return stock
      .filter((s) => branchFilter === 'all' || s.branchId === branchFilter)
      .map((s) => {
        const itm = itemMap.get(s.itemId);
        const avail = computeAvailableStock(s);
        const costVal = s.onHand * (itm?.costPrice || 0);
        const retailVal = avail * (itm?.price || 0);
        return {
          Ref: itm?.refCode || s.itemId,
          Title: itm?.title || s.itemId,
          Branch: branches.find((b) => b.id === s.branchId)?.code || s.branchId,
          OnHand: s.onHand,
          Available: avail,
          Reserved: s.reserved,
          Damaged: s.damaged,
          CostValue: Math.round(costVal),
          RetailPotential: Math.round(retailVal),
        };
      });
  }, [stock, catalogue, branches, branchFilter]);

  const duesRows = useMemo(
    () =>
      publishers.map((p) => ({
        Code: p.code,
        Publisher: p.name,
        City: p.city,
        PO_Count: purchaseOrders.filter((po) => po.publisherId === p.id).length,
        Credit_Days: p.creditDays,
        Outstanding_Due_INR: p.outstandingDue,
      })),
    [publishers, purchaseOrders]
  );

  const handleExport = (format: 'csv' | 'xlsx') => {
    const data =
      reportTab === 'sales'
        ? salesSummary.filtered.map((o) => ({
            Order: o.refCode,
            Type: o.type,
            Customer: o.customerName,
            Total: o.grandTotal,
            Paid: o.paidTotal,
            Due: o.dueAmount,
            Status: o.status,
          }))
        : reportTab === 'valuation'
        ? valuationRows
        : reportTab === 'dues'
        ? duesRows
        : returns.map((r) => ({
            Return: r.refCode,
            Qty: r.quantity,
            Condition: r.condition,
            Reason: r.reason,
            Credit_INR: r.refundAmount,
            Status: r.status,
          }));
    const name = `leo-bookverse-${reportTab}-report`;
    if (format === 'csv') exportToCSV(data as Record<string, unknown>[], `${name}.csv`);
    else exportToExcel(data as Record<string, unknown>[], `${name}.xlsx`, reportTab);
    notify(`Exported ${reportTab} report (${format.toUpperCase()})`, 'success');
  };

  return (
    <div className="space-y-5 print-surface">
      <PrintHeader docTitle={`Business Report — ${reportTab.toUpperCase()}`} profile={settings.businessProfile} />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            Reports &amp; Financial Summaries
          </h1>
          <p className="text-sm text-ink-500 dark:text-ivory-300 mt-0.5">
            All metrics, charts, and exports are computed dynamically from the same filtered dataset (INR).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
            <option value="all">All Branches</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <button onClick={() => handleExport('csv')} className="btn-secondary text-xs py-1.5">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button onClick={() => handleExport('xlsx')} className="btn-secondary text-xs py-1.5">
            <Download className="h-3.5 w-3.5" /> Excel
          </button>
          <button onClick={() => window.print()} className="btn-primary text-xs py-1.5">
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      <div className="inline-flex rounded-lg border border-ivory-300 dark:border-[#2F3A4D] bg-white dark:bg-[#171C26] p-1 no-print">
        {[
          { id: 'sales', label: 'Sales & Receivables' },
          { id: 'valuation', label: 'Stock Valuation' },
          { id: 'dues', label: 'Publisher Dues' },
          { id: 'returns', label: 'Returns Analysis' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setReportTab(t.id as typeof reportTab)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${reportTab === t.id ? 'bg-plum-600 text-white' : 'text-ink-600 dark:text-ivory-200'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {reportTab === 'sales' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-surface p-4"><div className="text-[10px] uppercase text-ink-400">Net Sales</div><div className="text-xl font-bold mt-1">{formatCurrency(salesSummary.net)}</div></div>
            <div className="card-surface p-4"><div className="text-[10px] uppercase text-ink-400">Discounts Given</div><div className="text-xl font-bold text-emerald-700 mt-1">{formatCurrency(salesSummary.discount)}</div></div>
            <div className="card-surface p-4"><div className="text-[10px] uppercase text-ink-400">GST Collected</div><div className="text-xl font-bold mt-1">{formatCurrency(salesSummary.tax)}</div></div>
            <div className="card-surface p-4"><div className="text-[10px] uppercase text-ink-400">Outstanding Dues</div><div className="text-xl font-bold text-rose-600 mt-1">{formatCurrency(salesSummary.due)}</div></div>
          </div>
          <div className="card-surface p-5">
            <h2 className="text-sm font-serif font-semibold mb-3">Sales vs Collected by Branch (INR)</h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesSummary.chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatCurrency(Number(v ?? 0))} />
                  <Bar dataKey="Sales" fill="#1C3144" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Collected" fill="#6B2D5C" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {reportTab === 'valuation' && (
        <div className="card-surface overflow-hidden">
          <div className="p-4 border-b border-ivory-200 dark:border-[#242D3E] flex justify-between text-xs font-semibold">
            <span>Total Cost Valuation: {formatCurrency(valuationRows.reduce((s, r) => s + r.CostValue, 0))}</span>
            <span>Available Retail Value: {formatCurrency(valuationRows.reduce((s, r) => s + r.RetailPotential, 0))}</span>
          </div>
          <table className="w-full text-xs">
            <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 border-b border-ivory-200">
              <tr>
                <th className="text-left px-4 py-2.5">Ref</th>
                <th className="text-left px-3 py-2.5">Title</th>
                <th className="text-left px-3 py-2.5">Branch</th>
                <th className="text-right px-3 py-2.5">On Hand</th>
                <th className="text-right px-3 py-2.5">Available</th>
                <th className="text-right px-3 py-2.5">Cost Value</th>
                <th className="text-right px-4 py-2.5">Retail Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
              {valuationRows.map((r, i) => (
                <tr key={i}>
                  <td className="px-4 py-2.5 font-mono">{r.Ref}</td>
                  <td className="px-3 py-2.5 font-medium">{r.Title}</td>
                  <td className="px-3 py-2.5">{r.Branch}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.OnHand}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.Available}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(r.CostValue)}</td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatCurrency(r.RetailPotential)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {reportTab === 'dues' && (
        <div className="card-surface overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 border-b border-ivory-200">
              <tr>
                <th className="text-left px-4 py-2.5">Code</th>
                <th className="text-left px-3 py-2.5">Publisher</th>
                <th className="text-left px-3 py-2.5">City</th>
                <th className="text-right px-3 py-2.5">PO Count</th>
                <th className="text-right px-3 py-2.5">Credit Days</th>
                <th className="text-right px-4 py-2.5">Outstanding Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
              {duesRows.map((r) => (
                <tr key={r.Code}>
                  <td className="px-4 py-2.5 font-mono">{r.Code}</td>
                  <td className="px-3 py-2.5 font-medium">{r.Publisher}</td>
                  <td className="px-3 py-2.5">{r.City}</td>
                  <td className="px-3 py-2.5 text-right">{r.PO_Count}</td>
                  <td className="px-3 py-2.5 text-right">{r.Credit_Days}</td>
                  <td className="px-4 py-2.5 text-right font-bold text-rose-600 tabular-nums">{formatCurrency(r.Outstanding_Due_INR)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {reportTab === 'returns' && (
        <div className="card-surface overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 border-b border-ivory-200">
              <tr>
                <th className="text-left px-4 py-2.5">Return Ref</th>
                <th className="text-right px-3 py-2.5">Qty</th>
                <th className="text-left px-3 py-2.5">Condition</th>
                <th className="text-left px-3 py-2.5">Reason</th>
                <th className="text-right px-3 py-2.5">Credit Value</th>
                <th className="text-left px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
              {returns.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-mono font-semibold">{r.refCode}</td>
                  <td className="px-3 py-2.5 text-right">{r.quantity}</td>
                  <td className="px-3 py-2.5 capitalize">{r.condition.replace('_', ' ')}</td>
                  <td className="px-3 py-2.5">{r.reason}</td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatCurrency(r.refundAmount)}</td>
                  <td className="px-4 py-2.5 capitalize">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
