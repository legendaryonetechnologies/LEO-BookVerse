import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, CheckCircle2, XCircle, PackageCheck } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { checkReturnEligibility, hasPermission } from '../../utils/rules';
import { formatCurrency, formatDate } from '../../utils/format';
import { StatusBadge, statusToneFor } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { ReturnCondition } from '../../types/domain';

export const ReturnsPage: React.FC = () => {
  const { notify } = useToast();
  const {
    returns,
    orders,
    catalogue,
    settings,
    activeRole,
    createReturn,
    processReturnStatus,
  } = useBookVerseStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [orderId, setOrderId] = useState(orders.find((o) => o.status === 'completed')?.id || '');
  const [itemId, setItemId] = useState('');
  const [qty, setQty] = useState('1');
  const [reason, setReason] = useState(settings.dictionaries.returnReasons[0] || '');
  const [condition, setCondition] = useState<ReturnCondition>('resellable');
  const [notes, setNotes] = useState('');

  const canApprove = hasPermission(activeRole, 'returns:approve');
  const canWrite = hasPermission(activeRole, 'returns:write');

  const selectedOrder = orders.find((o) => o.id === orderId);
  const orderItems = selectedOrder?.lines.filter((l) => !l.isOptionalSkipped) || [];

  const eligibilityPreview = useMemo(() => {
    if (!selectedOrder || !itemId) return null;
    return checkReturnEligibility(
      selectedOrder,
      itemId,
      Math.max(1, Number(qty) || 1),
      returns,
      settings.rules.returnWindowDays
    );
  }, [selectedOrder, itemId, qty, returns, settings.rules.returnWindowDays]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderId || !itemId) {
      notify('Select an order and item', 'error');
      return;
    }
    const res = createReturn({
      orderId,
      itemId,
      quantity: Math.max(1, Number(qty) || 1),
      reason,
      condition,
      notes: notes.trim() || undefined,
    });
    if (res.ok && res.data) {
      notify(
        'Return request logged',
        res.data.eligibilityPassed ? 'success' : 'info',
        res.data.eligibilityNote
      );
      setModalOpen(false);
      setNotes('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            Returns &amp; Eligibility Queue
          </h1>
          <p className="text-sm text-ink-500 dark:text-ivory-300 mt-0.5">
            Policy window: {settings.rules.returnWindowDays} days. Resellable returns restock automatically; damaged units route to the damaged bucket.
          </p>
        </div>
        {canWrite && (
          <button
            onClick={() => {
              const firstOrd = orders.find((o) => ['completed', 'dispatched'].includes(o.status));
              setOrderId(firstOrd?.id || '');
              setItemId(firstOrd?.lines[0]?.itemId || '');
              setModalOpen(true);
            }}
            className="btn-primary text-xs py-1.5"
          >
            <Plus className="h-3.5 w-3.5" /> Log Return
          </button>
        )}
      </div>

      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 uppercase tracking-wider text-[10px] border-b border-ivory-200">
              <tr>
                <th className="text-left px-4 py-3">Return / Order</th>
                <th className="text-left px-3 py-3">Book / SKU</th>
                <th className="text-right px-3 py-3">Qty</th>
                <th className="text-left px-3 py-3">Condition &amp; Reason</th>
                <th className="text-left px-3 py-3">Eligibility</th>
                <th className="text-right px-3 py-3">Credit Value</th>
                <th className="text-left px-3 py-3">Status</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
              {returns.map((r) => {
                const ord = orders.find((o) => o.id === r.orderId);
                const itm = catalogue.find((c) => c.id === r.itemId);
                return (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold">{r.refCode}</div>
                      <Link to={`/orders/${r.orderId}`} className="font-mono text-[10px] text-plum-600 hover:underline">
                        {ord?.refCode || r.orderId}
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium">{itm?.title || r.itemId}</div>
                      <div className="text-[10px] text-ink-400">{formatDate(r.createdAt)}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums">{r.quantity}</td>
                    <td className="px-3 py-3">
                      <StatusBadge label={r.condition} tone={statusToneFor(r.condition)} />
                      <div className="text-[10px] text-ink-500 mt-0.5">{r.reason}</div>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge
                        label={r.eligibilityPassed ? 'Eligible' : 'Needs Review'}
                        tone={r.eligibilityPassed ? 'success' : 'warning'}
                      />
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums">
                      {formatCurrency(r.refundAmount)}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge label={r.status} tone={statusToneFor(r.status)} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {canApprove && r.status === 'pending' && (
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => {
                              processReturnStatus(r.id, 'approved');
                              notify('Return approved', 'success', r.refCode);
                            }}
                            className="p-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            title="Approve return"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => {
                              processReturnStatus(r.id, 'rejected');
                              notify('Return rejected', 'info', r.refCode);
                            }}
                            className="p-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100"
                            title="Reject return"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                      {canApprove && r.status === 'approved' && (
                        <button
                          onClick={() => {
                            processReturnStatus(r.id, 'completed');
                            notify('Return reconciled into stock', 'success', r.refCode);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-plum-50 text-plum-700 hover:bg-plum-100 text-[11px] font-medium"
                        >
                          <PackageCheck className="h-3.5 w-3.5" /> Reconcile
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Customer / School Return" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label-text">Linked Order</label>
            <select
              value={orderId}
              onChange={(e) => {
                setOrderId(e.target.value);
                const ord = orders.find((o) => o.id === e.target.value);
                setItemId(ord?.lines[0]?.itemId || '');
              }}
              className="input-field"
            >
              {orders.map((o) => (
                <option key={o.id} value={o.id}>{o.refCode} — {o.customerName} ({o.status})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Returned Item</label>
              <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="input-field">
                {orderItems.map((l) => {
                  const itm = catalogue.find((c) => c.id === l.itemId);
                  return <option key={l.id} value={l.itemId}>{itm?.title || l.itemId} (Sold: {l.quantity})</option>;
                })}
              </select>
            </div>
            <div>
              <label className="label-text">Returned Qty</label>
              <input type="number" min="1" required value={qty} onChange={(e) => setQty(e.target.value)} className="input-field" />
            </div>
          </div>
          {eligibilityPreview && (
            <div className={`p-3 rounded-lg text-xs border ${eligibilityPreview.eligible ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
              <strong>{eligibilityPreview.eligible ? 'Eligibility Check Passed:' : 'Manual Review Flagged:'}</strong>{' '}
              {eligibilityPreview.reason}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Condition</label>
              <select value={condition} onChange={(e) => setCondition(e.target.value as ReturnCondition)} className="input-field">
                <option value="resellable">Resellable (restocks available)</option>
                <option value="wrong_edition">Wrong Edition (exchange eligible)</option>
                <option value="damaged">Damaged (routes to damaged bucket)</option>
                <option value="defective">Defective Print</option>
              </select>
            </div>
            <div>
              <label className="label-text">Reason</label>
              <select value={reason} onChange={(e) => setReason(e.target.value)} className="input-field">
                {settings.dictionaries.returnReasons.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label-text">Notes</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Submit Return</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
