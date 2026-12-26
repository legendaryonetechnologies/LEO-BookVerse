import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, PackageCheck, Printer, RotateCcw, IndianRupee } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { hasPermission } from '../../utils/rules';
import { formatCurrency, formatDate } from '../../utils/format';
import { StatusBadge, statusToneFor } from '../../components/ui/StatusBadge';
import { EmptyState, PrintHeader } from '../../components/ui/Common';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export const PurchaseOrderDetailPage: React.FC = () => {
  const { id } = useParams();
  const { notify } = useToast();
  const {
    purchaseOrders,
    publishers,
    branches,
    catalogue,
    settings,
    activeRole,
    receivePurchaseOrder,
    returnToSupplier,
    recordSupplierPayment,
  } = useBookVerseStore();

  const po = purchaseOrders.find((p) => p.id === id);
  const [recvModal, setRecvModal] = useState(false);
  const [recvQtys, setRecvQtys] = useState<Record<string, number>>({});
  const [markBackorder, setMarkBackorder] = useState(false);
  const [supRetModal, setSupRetModal] = useState(false);
  const [retItemId, setRetItemId] = useState('');
  const [retQty, setRetQty] = useState('1');
  const [retNote, setRetNote] = useState('');
  const [payModal, setPayModal] = useState(false);
  const [payAmt, setPayAmt] = useState('');

  if (!po) {
    return (
      <div className="card-surface">
        <EmptyState title="Purchase Order not found" description="Return to Purchasing list." action={<Link to="/purchasing" className="btn-secondary">Back</Link>} />
      </div>
    );
  }

  const pub = publishers.find((p) => p.id === po.publisherId);
  const br = branches.find((b) => b.id === po.branchId);
  const due = Math.max(0, po.totalAmount - po.paidAmount);
  const canReceive = hasPermission(activeRole, 'purchasing:receive');

  const openReceive = () => {
    const init: Record<string, number> = {};
    po.lines.forEach((l) => {
      init[l.itemId] = Math.max(0, l.orderedQty - l.receivedQty);
    });
    setRecvQtys(init);
    setRecvModal(true);
  };

  const handleReceive = (e: React.FormEvent) => {
    e.preventDefault();
    const res = receivePurchaseOrder({
      poId: po.id,
      receipts: po.lines.map((l) => ({ itemId: l.itemId, receiveQty: recvQtys[l.itemId] || 0 })),
      markBackorderRemaining: markBackorder,
    });
    if (!res.ok) {
      notify('Receipt error', 'error', res.error);
      return;
    }
    notify('Stock received & ledger updated', 'success', po.refCode);
    setRecvModal(false);
  };

  const handleSupReturn = (e: React.FormEvent) => {
    e.preventDefault();
    const res = returnToSupplier({
      poId: po.id,
      itemId: retItemId,
      quantity: Number(retQty) || 1,
      note: retNote || 'Damaged / excess returned to publisher',
    });
    if (!res.ok) {
      notify('Return blocked', 'error', res.error);
      return;
    }
    notify('Supplier return recorded', 'success', 'Stock reduced & supplier due adjusted.');
    setSupRetModal(false);
  };

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordSupplierPayment(po.id, Number(payAmt) || 0);
    if (!res.ok) {
      notify('Payment error', 'error', res.error);
      return;
    }
    notify('Demo supplier payment recorded', 'success');
    setPayModal(false);
    setPayAmt('');
  };

  return (
    <div className="space-y-5 print-surface">
      <PrintHeader docTitle="Purchase Order" docRef={po.refCode} profile={settings.businessProfile} />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <Link to="/purchasing" className="btn-secondary p-2"><ArrowLeft className="h-4 w-4" /></Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-ink-400">{po.refCode}</span>
              <StatusBadge label={po.status} tone={statusToneFor(po.status)} />
            </div>
            <h1 className="text-xl font-serif font-bold text-ink-800 dark:text-ivory-50">{pub?.name}</h1>
            <p className="text-xs text-ink-500">Deliver to {br?.name} · Expected {formatDate(po.expectedDate)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => window.print()} className="btn-secondary text-xs py-1.5">
            <Printer className="h-3.5 w-3.5" /> Print PO
          </button>
          {canReceive && due > 0 && (
            <button onClick={() => { setPayAmt(String(due)); setPayModal(true); }} className="btn-secondary text-xs py-1.5">
              <IndianRupee className="h-3.5 w-3.5" /> Record Payment
            </button>
          )}
          {canReceive && po.status !== 'received' && (
            <button onClick={openReceive} className="btn-primary text-xs py-1.5">
              <PackageCheck className="h-3.5 w-3.5" /> Receive Units
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4"><div className="text-[10px] uppercase text-ink-400">PO Total</div><div className="text-lg font-bold mt-1">{formatCurrency(po.totalAmount)}</div></div>
        <div className="card-surface p-4"><div className="text-[10px] uppercase text-ink-400">Paid (Demo)</div><div className="text-lg font-bold text-emerald-700 mt-1">{formatCurrency(po.paidAmount)}</div></div>
        <div className="card-surface p-4"><div className="text-[10px] uppercase text-ink-400">Supplier Due</div><div className="text-lg font-bold text-rose-600 mt-1">{formatCurrency(due)}</div></div>
        <div className="card-surface p-4"><div className="text-[10px] uppercase text-ink-400">Request Ref</div><div className="text-sm font-mono font-semibold mt-1">{po.requestRef || '—'}</div></div>
      </div>

      <div className="card-surface overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 border-b border-ivory-200">
            <tr>
              <th className="text-left px-4 py-3">Edition / SKU</th>
              <th className="text-right px-3 py-3">Ordered</th>
              <th className="text-right px-3 py-3">Received</th>
              <th className="text-right px-3 py-3">Returned</th>
              <th className="text-right px-3 py-3">Unit Rate</th>
              <th className="text-right px-3 py-3">GST %</th>
              <th className="text-right px-4 py-3 no-print">Supplier Return</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
            {po.lines.map((l) => {
              const itm = catalogue.find((c) => c.id === l.itemId);
              const maxRet = l.receivedQty - l.returnedToSupplierQty;
              return (
                <tr key={l.itemId}>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{itm?.title || l.itemId}</div>
                    <div className="text-[10px] font-mono text-ink-400">{itm?.isbnOrSku}</div>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{l.orderedQty}</td>
                  <td className="px-3 py-3 text-right tabular-nums font-bold text-emerald-700">{l.receivedQty}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-rose-600">{l.returnedToSupplierQty}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatCurrency(l.unitRate)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{l.taxRate}%</td>
                  <td className="px-4 py-3 text-right no-print">
                    {canReceive && maxRet > 0 && (
                      <button
                        onClick={() => { setRetItemId(l.itemId); setRetQty('1'); setSupRetModal(true); }}
                        className="text-xs text-rose-600 hover:underline inline-flex items-center gap-1"
                      >
                        <RotateCcw className="h-3 w-3" /> Return
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={recvModal} onClose={() => setRecvModal(false)} title={`Receive Units — ${po.refCode}`} size="md">
        <form onSubmit={handleReceive} className="space-y-4">
          {po.lines.map((l) => {
            const itm = catalogue.find((c) => c.id === l.itemId);
            const rem = Math.max(0, l.orderedQty - l.receivedQty);
            return (
              <div key={l.itemId} className="flex items-center justify-between gap-3">
                <div className="text-xs min-w-0">
                  <div className="font-semibold truncate">{itm?.title}</div>
                  <div className="text-ink-400">Remaining: {rem} of {l.orderedQty}</div>
                </div>
                <input
                  type="number"
                  min="0"
                  max={rem}
                  value={recvQtys[l.itemId] ?? 0}
                  onChange={(e) => setRecvQtys((prev) => ({ ...prev, [l.itemId]: Number(e.target.value) || 0 }))}
                  className="input-field w-24 text-right"
                />
              </div>
            );
          })}
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={markBackorder} onChange={(e) => setMarkBackorder(e.target.checked)} className="rounded text-plum-600" />
            Flag remaining unreceived units as Backordered
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRecvModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Receive into Stock</button>
          </div>
        </form>
      </Modal>

      <Modal open={supRetModal} onClose={() => setSupRetModal(false)} title="Return Units to Supplier" size="sm">
        <form onSubmit={handleSupReturn} className="space-y-3">
          <div><label className="label-text">Return Quantity</label><input type="number" min="1" required value={retQty} onChange={(e) => setRetQty(e.target.value)} className="input-field" /></div>
          <div><label className="label-text">Reason</label><input required value={retNote} onChange={(e) => setRetNote(e.target.value)} placeholder="e.g. Damaged binding" className="input-field" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSupRetModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-danger">Confirm Return</button>
          </div>
        </form>
      </Modal>

      <Modal open={payModal} onClose={() => setPayModal(false)} title="Record Supplier Payment (Demo)" subtitle="Simulated local ledger entry — no real payment processed." size="sm">
        <form onSubmit={handlePay} className="space-y-3">
          <div><label className="label-text">Amount (₹)</label><input type="number" min="1" step="0.01" required value={payAmt} onChange={(e) => setPayAmt(e.target.value)} className="input-field" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Record Demo Payment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
