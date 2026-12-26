import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Printer, IndianRupee, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { computeLineTotals, hasPermission } from '../../utils/rules';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { StatusBadge, statusToneFor } from '../../components/ui/StatusBadge';
import { EmptyState, PrintHeader } from '../../components/ui/Common';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { PaymentMethod } from '../../types/domain';

export const OrderDetailPage: React.FC = () => {
  const { id } = useParams();
  const { notify } = useToast();
  const {
    orders,
    catalogue,
    branches,
    settings,
    activeRole,
    transitionOrderStatus,
    recordOrderPayment,
  } = useBookVerseStore();

  const order = orders.find((o) => o.id === id);
  const [payModal, setPayModal] = useState(false);
  const [payAmt, setPayAmt] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('upi');
  const [payRef, setPayRef] = useState('');

  if (!order) {
    return (
      <div className="card-surface">
        <EmptyState title="Order not found" description="Return to Orders list." action={<Link to="/orders" className="btn-secondary">Back</Link>} />
      </div>
    );
  }

  const branch = branches.find((b) => b.id === order.branchId);
  const canFulfil = hasPermission(activeRole, 'orders:fulfil');
  const canCancel = hasPermission(activeRole, 'orders:cancel');

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordOrderPayment(order.id, Number(payAmt) || 0, payMethod, payRef);
    if (!res.ok) {
      notify('Payment error', 'error', res.error);
      return;
    }
    notify('Demo payment recorded', 'success');
    setPayModal(false);
    setPayAmt('');
    setPayRef('');
  };

  return (
    <div className="space-y-5 print-surface">
      <PrintHeader
        docTitle={order.type === 'counter_pos' ? 'Counter Receipt (Demo)' : 'School Order & Packing Slip'}
        docRef={`${order.refCode} / ${order.invoiceCode}`}
        profile={settings.businessProfile}
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <Link to="/orders" className="btn-secondary p-2"><ArrowLeft className="h-4 w-4" /></Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-ink-400">{order.refCode} · {order.invoiceCode}</span>
              <StatusBadge label={order.status} tone={statusToneFor(order.status)} />
            </div>
            <h1 className="text-xl font-serif font-bold text-ink-800 dark:text-ivory-50">
              {order.customerName}
            </h1>
            <p className="text-xs text-ink-500">
              {branch?.name} · {order.fulfilmentMode} · {formatDateTime(order.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => window.print()} className="btn-secondary text-xs py-1.5">
            <Printer className="h-3.5 w-3.5" /> Print Receipt
          </button>
          {order.dueAmount > 0 && !['cancelled', 'reversed'].includes(order.status) && (
            <button onClick={() => { setPayAmt(String(order.dueAmount)); setPayModal(true); }} className="btn-secondary text-xs py-1.5">
              <IndianRupee className="h-3.5 w-3.5" /> Record Payment
            </button>
          )}
          {canFulfil && ['draft', 'confirmed', 'picking', 'ready_pickup'].includes(order.status) && (
            <button
              onClick={() => {
                const res = transitionOrderStatus(order.id, 'completed');
                if (res.ok) notify('Order fulfilled', 'success', 'On-hand deducted & reservation released without double deduction.');
              }}
              className="btn-primary text-xs py-1.5"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Complete &amp; Dispatch
            </button>
          )}
          {canCancel && ['draft', 'confirmed', 'picking', 'ready_pickup'].includes(order.status) && (
            <button
              onClick={() => {
                transitionOrderStatus(order.id, 'cancelled');
                notify('Order cancelled & stock released', 'info');
              }}
              className="btn-danger text-xs py-1.5"
            >
              <XCircle className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
          {canCancel && order.status === 'completed' && (
            <button
              onClick={() => {
                transitionOrderStatus(order.id, 'reversed');
                notify('Order reversed & stock restored', 'info');
              }}
              className="btn-secondary text-xs py-1.5 text-rose-600"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reverse Order
            </button>
          )}
        </div>
      </div>

      {/* Line Items */}
      <div className="card-surface overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 border-b border-ivory-200">
            <tr>
              <th className="text-left px-4 py-3">Item / ISBN</th>
              <th className="text-right px-3 py-3">Qty</th>
              <th className="text-right px-3 py-3">Reserved / Fulfilled</th>
              <th className="text-right px-3 py-3">Rate</th>
              <th className="text-right px-3 py-3">Disc %</th>
              <th className="text-right px-3 py-3">GST %</th>
              <th className="text-right px-4 py-3">Line Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
            {order.lines.map((l) => {
              const itm = catalogue.find((c) => c.id === l.itemId);
              const lt = computeLineTotals(l);
              return (
                <tr key={l.id} className={l.isOptionalSkipped ? 'opacity-45 line-through' : ''}>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{itm?.title || l.itemId}</div>
                    <div className="text-[10px] font-mono text-ink-400">
                      {itm?.isbnOrSku} {l.bundleLabel ? `· ${l.bundleLabel}` : ''}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{l.quantity}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-ink-500">
                    {l.reservedQty} / {l.fulfilledQty}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatCurrency(l.unitPrice)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{l.discountPercent}%</td>
                  <td className="px-3 py-3 text-right tabular-nums">{l.taxRate}%</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCurrency(lt.total)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals & Payment History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-serif font-semibold">Payment Entries (Simulated Demo)</h2>
          {order.payments.length === 0 ? (
            <div className="text-xs text-ink-500">No payments recorded yet.</div>
          ) : (
            <div className="space-y-2">
              {order.payments.map((p) => (
                <div key={p.id} className="flex justify-between items-center text-xs p-2.5 rounded-lg bg-ivory-50 dark:bg-[#131822]">
                  <div>
                    <div className="font-semibold uppercase">{p.method.replace('_', ' ')} · <span className="font-mono font-normal">{p.reference}</span></div>
                    <div className="text-[10px] text-ink-400">{formatDateTime(p.recordedAt)} · {p.simulatedNote}</div>
                  </div>
                  <div className="font-bold text-emerald-700 tabular-nums">{formatCurrency(p.amount)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-surface p-5 space-y-2 text-xs">
          <div className="flex justify-between text-ink-500"><span>Subtotal</span><span className="tabular-nums">{formatCurrency(order.subtotal)}</span></div>
          <div className="flex justify-between text-emerald-700"><span>Discount</span><span className="tabular-nums">−{formatCurrency(order.discountTotal)}</span></div>
          <div className="flex justify-between text-ink-500"><span>GST / Tax</span><span className="tabular-nums">{formatCurrency(order.taxTotal)}</span></div>
          <div className="flex justify-between text-base font-bold pt-2 border-t border-ivory-200 dark:border-[#242D3E]">
            <span>Grand Total</span><span className="tabular-nums">{formatCurrency(order.grandTotal)}</span>
          </div>
          <div className="flex justify-between text-emerald-700 font-semibold"><span>Paid Total</span><span className="tabular-nums">{formatCurrency(order.paidTotal)}</span></div>
          <div className="flex justify-between text-rose-600 font-bold"><span>Outstanding Balance</span><span className="tabular-nums">{formatCurrency(order.dueAmount)}</span></div>
        </div>
      </div>

      <div className="hidden print:block text-[10px] text-gray-500 pt-4 border-t border-gray-300">
        {settings.businessProfile.receiptFooter}
      </div>

      <Modal open={payModal} onClose={() => setPayModal(false)} title="Record Order Payment (Demo)" subtitle="Simulated local entry only — no real transaction occurs." size="sm">
        <form onSubmit={handlePay} className="space-y-3">
          <div><label className="label-text">Amount (₹)</label><input type="number" step="0.01" min="1" required value={payAmt} onChange={(e) => setPayAmt(e.target.value)} className="input-field" /></div>
          <div>
            <label className="label-text">Method</label>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="input-field">
              <option value="upi">UPI (Demo)</option>
              <option value="cash">Cash (Demo)</option>
              <option value="card">Card (Demo)</option>
              <option value="bank_transfer">Bank Transfer (Demo)</option>
              <option value="school_credit">School Credit (Demo)</option>
            </select>
          </div>
          <div><label className="label-text">Reference Note</label><input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g. UPI-DEMO-123" className="input-field" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Demo Payment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
