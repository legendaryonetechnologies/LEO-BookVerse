import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Download } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { hasPermission } from '../../utils/rules';
import { formatCurrency, formatDate } from '../../utils/format';
import { exportToCSV } from '../../utils/export';
import { StatusBadge, statusToneFor } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export const PurchasingPage: React.FC = () => {
  const { notify } = useToast();
  const {
    purchaseOrders,
    publishers,
    branches,
    catalogue,
    activeRole,
    createPurchaseOrder,
    addPublisher,
  } = useBookVerseStore();

  const [tab, setTab] = useState<'pos' | 'publishers'>('pos');
  const [statusFilter, setStatusFilter] = useState('all');
  const [poModal, setPoModal] = useState(false);
  const [pubModal, setPubModal] = useState(false);

  const canWrite = hasPermission(activeRole, 'purchasing:write');
  const pubMap = useMemo(() => new Map(publishers.map((p) => [p.id, p])), [publishers]);
  const brMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  // New PO form
  const [poPub, setPoPub] = useState(publishers[0]?.id || '');
  const [poBranch, setPoBranch] = useState(branches[0]?.id || '');
  const [poExpected, setPoExpected] = useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 7);
    return dt.toISOString().slice(0, 10);
  });
  const [poReqRef, setPoReqRef] = useState('');
  const [poItem, setPoItem] = useState(catalogue[0]?.id || '');
  const [poQty, setPoQty] = useState('25');
  const [poNotes, setPoNotes] = useState('');

  // New Publisher form
  const [pName, setPName] = useState('');
  const [pContact, setPContact] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pCity, setPCity] = useState('Chennai');

  const filteredPOs = useMemo(
    () => purchaseOrders.filter((p) => statusFilter === 'all' || p.status === statusFilter),
    [purchaseOrders, statusFilter]
  );

  const handleCreatePO = (e: React.FormEvent) => {
    e.preventDefault();
    const itm = catalogue.find((c) => c.id === poItem);
    if (!itm) return;
    const res = createPurchaseOrder({
      publisherId: poPub,
      branchId: poBranch,
      requestRef: poReqRef.trim() || undefined,
      expectedDate: poExpected,
      notes: poNotes.trim() || undefined,
      lines: [
        {
          itemId: itm.id,
          orderedQty: Math.max(1, Number(poQty) || 1),
          unitRate: itm.costPrice,
          taxRate: itm.taxRate,
        },
      ],
    });
    if (res.ok && res.data) {
      notify('Purchase Order raised', 'success', res.data.refCode);
      setPoModal(false);
      setPoNotes('');
      setPoReqRef('');
    }
  };

  const handleAddPub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    addPublisher({
      name: pName.trim(),
      contactPerson: pContact.trim() || 'Sales Desk',
      phone: pPhone.trim() || '+91 98400 00000',
      email: pEmail.trim() || 'orders@publisher.demo',
      city: pCity.trim(),
      creditDays: 30,
    });
    notify('Publisher added', 'success', pName);
    setPubModal(false);
    setPName('');
    setPContact('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            Publisher &amp; Purchasing
          </h1>
          <p className="text-sm text-ink-500 dark:text-ivory-300 mt-0.5">
            Manage purchase orders, backorders, partial receipts, supplier returns, and dues.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              exportToCSV(
                filteredPOs.map((p) => ({
                  PO: p.refCode,
                  Publisher: pubMap.get(p.publisherId)?.name,
                  Branch: brMap.get(p.branchId)?.name,
                  Expected: p.expectedDate,
                  Total_INR: p.totalAmount,
                  Paid_INR: p.paidAmount,
                  Status: p.status,
                })),
                'leo-bookverse-purchase-orders.csv'
              )
            }
            className="btn-secondary text-xs py-1.5"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          {canWrite && (
            <>
              <button onClick={() => setPubModal(true)} className="btn-secondary text-xs py-1.5">
                <Plus className="h-3.5 w-3.5" /> Add Publisher
              </button>
              <button onClick={() => setPoModal(true)} className="btn-primary text-xs py-1.5">
                <Plus className="h-3.5 w-3.5" /> Raise PO
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-ivory-300 dark:border-[#2F3A4D] bg-white dark:bg-[#171C26] p-1">
          <button
            onClick={() => setTab('pos')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${tab === 'pos' ? 'bg-plum-600 text-white' : 'text-ink-600 dark:text-ivory-200'}`}
          >
            Purchase Orders ({purchaseOrders.length})
          </button>
          <button
            onClick={() => setTab('publishers')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${tab === 'publishers' ? 'bg-plum-600 text-white' : 'text-ink-600 dark:text-ivory-200'}`}
          >
            Publishers ({publishers.length})
          </button>
        </div>

        {tab === 'pos' && (
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
            <option value="all">All Statuses</option>
            <option value="ordered">Ordered</option>
            <option value="partially_received">Partially Received</option>
            <option value="backordered">Backordered</option>
            <option value="received">Received</option>
          </select>
        )}
      </div>

      {tab === 'pos' ? (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 uppercase tracking-wider text-[10px] border-b border-ivory-200">
                <tr>
                  <th className="text-left px-4 py-3">PO Ref</th>
                  <th className="text-left px-3 py-3">Publisher</th>
                  <th className="text-left px-3 py-3">Branch</th>
                  <th className="text-right px-3 py-3">Ordered / Recv</th>
                  <th className="text-right px-3 py-3">Total Amount</th>
                  <th className="text-right px-3 py-3">Due</th>
                  <th className="text-left px-3 py-3">Expected</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                {filteredPOs.map((po) => {
                  const ordQty = po.lines.reduce((s, l) => s + l.orderedQty, 0);
                  const recQty = po.lines.reduce((s, l) => s + l.receivedQty, 0);
                  const due = Math.max(0, po.totalAmount - po.paidAmount);
                  return (
                    <tr key={po.id} className="hover:bg-ivory-100/60 dark:hover:bg-[#1D2433]">
                      <td className="px-4 py-3">
                        <Link to={`/purchasing/${po.id}`} className="font-mono font-bold text-plum-700 hover:underline">
                          {po.refCode}
                        </Link>
                        {po.requestRef && <div className="text-[10px] text-ink-400">{po.requestRef}</div>}
                      </td>
                      <td className="px-3 py-3 font-medium">{pubMap.get(po.publisherId)?.name}</td>
                      <td className="px-3 py-3">{brMap.get(po.branchId)?.code}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{recQty} / {ordQty}</td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums">{formatCurrency(po.totalAmount)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-rose-600 font-medium">{formatCurrency(due)}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{formatDate(po.expectedDate)}</td>
                      <td className="px-4 py-3"><StatusBadge label={po.status} tone={statusToneFor(po.status)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {publishers.map((p) => (
            <div key={p.id} className="card-surface p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-ink-400">{p.code}</span>
                <StatusBadge label={p.status} tone={statusToneFor(p.status)} />
              </div>
              <div className="text-sm font-serif font-bold text-ink-800 dark:text-ivory-50">{p.name}</div>
              <div className="text-xs text-ink-500">{p.contactPerson} · {p.city}</div>
              <div className="text-[11px] font-mono text-ink-400">{p.phone} · {p.email}</div>
              <div className="pt-2 border-t border-ivory-200 dark:border-[#242D3E] flex justify-between text-xs">
                <span className="text-ink-500">Supplier Due</span>
                <span className="font-bold text-rose-600 tabular-nums">{formatCurrency(p.outstandingDue)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Raise PO Modal */}
      <Modal open={poModal} onClose={() => setPoModal(false)} title="Raise Publisher Purchase Order" size="md">
        <form onSubmit={handleCreatePO} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Publisher</label>
              <select value={poPub} onChange={(e) => setPoPub(e.target.value)} className="input-field">
                {publishers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Delivery Branch</label>
              <select value={poBranch} onChange={(e) => setPoBranch(e.target.value)} className="input-field">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label-text">Book / Stationery SKU</label>
            <select value={poItem} onChange={(e) => setPoItem(e.target.value)} className="input-field">
              {catalogue.map((c) => (
                <option key={c.id} value={c.id}>{c.refCode} — {c.title} (Cost ₹{c.costPrice})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Order Quantity</label>
              <input type="number" min="1" required value={poQty} onChange={(e) => setPoQty(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-text">Expected Date</label>
              <input type="date" required value={poExpected} onChange={(e) => setPoExpected(e.target.value)} className="input-field" />
            </div>
          </div>
          <div>
            <label className="label-text">School Request Ref (Optional)</label>
            <input value={poReqRef} onChange={(e) => setPoReqRef(e.target.value)} placeholder="e.g. REQ-SCH-205" className="input-field" />
          </div>
          <div>
            <label className="label-text">Notes</label>
            <input value={poNotes} onChange={(e) => setPoNotes(e.target.value)} className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPoModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create PO</button>
          </div>
        </form>
      </Modal>

      {/* Add Publisher Modal */}
      <Modal open={pubModal} onClose={() => setPubModal(false)} title="Add Publisher / Supplier" size="sm">
        <form onSubmit={handleAddPub} className="space-y-3">
          <div><label className="label-text">Publisher Name *</label><input required value={pName} onChange={(e) => setPName(e.target.value)} className="input-field" /></div>
          <div><label className="label-text">Contact Person</label><input value={pContact} onChange={(e) => setPContact(e.target.value)} className="input-field" /></div>
          <div><label className="label-text">Phone</label><input value={pPhone} onChange={(e) => setPPhone(e.target.value)} className="input-field" /></div>
          <div><label className="label-text">Email</label><input value={pEmail} onChange={(e) => setPEmail(e.target.value)} className="input-field" /></div>
          <div><label className="label-text">City</label><input value={pCity} onChange={(e) => setPCity(e.target.value)} className="input-field" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPubModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
