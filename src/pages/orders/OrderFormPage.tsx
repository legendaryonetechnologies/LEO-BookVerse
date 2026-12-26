import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { computeOrderTotals } from '../../utils/rules';
import { formatCurrency, generateId } from '../../utils/format';
import { useToast } from '../../components/ui/Toast';
import { FulfilmentMode, OrderLineItem, OrderStatus, PaymentMethod } from '../../types/domain';

export const OrderFormPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { notify } = useToast();
  const { schools, booklists, catalogue, branches, settings, createOrder } = useBookVerseStore();

  const initialBlId = searchParams.get('booklistId') || '';
  const [branchId, setBranchId] = useState(settings.defaultBranchId);
  const [schoolId, setSchoolId] = useState(schools[0]?.id || '');
  const [booklistId, setBooklistId] = useState(initialBlId);
  const [bundleQty, setBundleQty] = useState('10');
  const [discountPct, setDiscountPct] = useState('5');
  const [fulfilmentMode, setFulfilmentMode] = useState<FulfilmentMode>('pickup');
  const [status, setStatus] = useState<OrderStatus>('confirmed');
  const [advancePaid, setAdvancePaid] = useState('0');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('bank_transfer');
  const [dueDate, setDueDate] = useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 14);
    return dt.toISOString().slice(0, 10);
  });
  const [lines, setLines] = useState<OrderLineItem[]>([]);
  const [notes, setNotes] = useState('');

  // Auto-expand bundle when selected
  useEffect(() => {
    if (!booklistId) return;
    const bl = booklists.find((b) => b.id === booklistId);
    if (!bl) return;
    setSchoolId(bl.schoolId);
    const bQty = Math.max(1, Number(bundleQty) || 1);
    const disc = Math.max(0, Number(discountPct) || 0);
    setLines(
      bl.components.map((comp) => {
        const itm = catalogue.find((c) => c.id === comp.itemId);
        return {
          id: generateId('ol'),
          kind: 'bundle_component',
          itemId: comp.itemId,
          bundleId: bl.id,
          bundleLabel: `${bl.className} · v${bl.version}`,
          quantity: comp.quantity * bQty,
          reservedQty: 0,
          fulfilledQty: 0,
          unitPrice: comp.unitPriceSnapshot,
          discountPercent: disc,
          taxRate: itm?.taxRate ?? 0,
          isOptionalSkipped: false,
        };
      })
    );
  }, [booklistId, bundleQty, discountPct, booklists, catalogue]);

  const totals = useMemo(() => computeOrderTotals(lines), [lines]);
  const selectedSchool = schools.find((s) => s.id === schoolId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lines.length) {
      notify('Select a school booklist bundle first', 'error');
      return;
    }
    const res = createOrder({
      type: 'school_order',
      branchId,
      schoolId,
      customerName: selectedSchool?.alias || 'School Account',
      customerPhone: selectedSchool?.phone,
      booklistId: booklistId || undefined,
      bundleQty: Number(bundleQty) || 1,
      fulfilmentMode,
      lines,
      status,
      paymentAmount: Number(advancePaid) || 0,
      paymentMethod: payMethod,
      dueDate,
      notes: notes.trim() || undefined,
    });
    if (!res.ok || !res.data) {
      notify('Order creation blocked', 'error', res.error);
      return;
    }
    notify('School order created', 'success', `${res.data.refCode} · ${status}`);
    navigate(`/orders/${res.data.id}`);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Link to="/orders" className="btn-secondary p-2"><ArrowLeft className="h-4 w-4" /></Link>
        <div>
          <h1 className="text-xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            Create Grouped School Order
          </h1>
          <p className="text-xs text-ink-500">
            Skip optional components for partial fulfilment without double stock deduction.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="card-surface p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="label-text">School Booklist Bundle</label>
            <select value={booklistId} onChange={(e) => setBooklistId(e.target.value)} className="input-field">
              <option value="">Choose a booklist…</option>
              {booklists.filter((b) => b.status !== 'archived').map((b) => (
                <option key={b.id} value={b.id}>{b.refCode} — {b.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Fulfilment Branch</label>
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="input-field">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Bundle Quantity</label>
            <input type="number" min="1" value={bundleQty} onChange={(e) => setBundleQty(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-text">School Discount (%)</label>
            <input type="number" min="0" max="40" step="0.5" value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-text">Fulfilment Mode</label>
            <select value={fulfilmentMode} onChange={(e) => setFulfilmentMode(e.target.value as FulfilmentMode)} className="input-field">
              <option value="pickup">School Pickup</option>
              <option value="delivery">Carton Delivery</option>
            </select>
          </div>
          <div>
            <label className="label-text">Initial Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)} className="input-field">
              <option value="draft">Draft (No stock hold)</option>
              <option value="confirmed">Confirmed (Reserve stock)</option>
              <option value="picking">Picking (Reserve stock)</option>
            </select>
          </div>
        </div>

        {lines.length > 0 && (
          <div className="card-surface overflow-hidden">
            <div className="px-5 py-3 border-b border-ivory-200 dark:border-[#242D3E] text-sm font-serif font-semibold">
              Expanded Bundle Components ({lines.filter((l) => !l.isOptionalSkipped).length} active)
            </div>
            <table className="w-full text-xs">
              <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 border-b border-ivory-200">
                <tr>
                  <th className="text-center px-3 py-2 w-16">Include</th>
                  <th className="text-left px-3 py-2">Book / SKU</th>
                  <th className="text-right px-3 py-2">Qty</th>
                  <th className="text-right px-3 py-2">Unit Price</th>
                  <th className="text-right px-4 py-2">GST %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                {lines.map((l, idx) => {
                  const itm = catalogue.find((c) => c.id === l.itemId);
                  return (
                    <tr key={l.id} className={l.isOptionalSkipped ? 'opacity-45' : ''}>
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={!l.isOptionalSkipped}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, isOptionalSkipped: !e.target.checked } : x
                              )
                            )
                          }
                          className="rounded text-plum-600"
                        />
                      </td>
                      <td className="px-3 py-2.5 font-medium">{itm?.title}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{l.quantity}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(l.unitPrice)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{l.taxRate}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="card-surface p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="label-text">Advance Paid (₹ Demo)</label>
            <input type="number" min="0" step="0.01" value={advancePaid} onChange={(e) => setAdvancePaid(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-text">Payment Method</label>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="input-field">
              <option value="bank_transfer">Bank Transfer (Demo)</option>
              <option value="school_credit">School Credit (Demo)</option>
              <option value="upi">UPI (Demo)</option>
            </select>
          </div>
          <div>
            <label className="label-text">Balance Due Date</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input-field" />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Packing / Delivery Notes</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Label cartons by section" className="input-field" />
          </div>
          <div className="text-right space-y-1 text-xs">
            <div>Discount: <span className="text-emerald-700">−{formatCurrency(totals.discountTotal)}</span></div>
            <div>Tax: {formatCurrency(totals.taxTotal)}</div>
            <div className="text-lg font-bold">Total: {formatCurrency(totals.grandTotal)}</div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Link to="/orders" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" /> Create School Order
          </button>
        </div>
      </form>
    </div>
  );
};
