import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Minus, Trash2, CheckCircle2 } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { computeOrderTotals, computeTotalAvailableForItem } from '../../utils/rules';
import { formatCurrency, generateId } from '../../utils/format';
import { useToast } from '../../components/ui/Toast';
import { OrderLineItem, PaymentMethod } from '../../types/domain';
import { BookCoverThumb } from '../../components/ui/Common';

export const POSPage: React.FC = () => {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { catalogue, stock, branches, settings, createOrder } = useBookVerseStore();

  const [branchId, setBranchId] = useState(settings.defaultBranchId);
  const [query, setQuery] = useState('');
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [cart, setCart] = useState<OrderLineItem[]>([]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogue.filter((c) => {
      if (c.status !== 'active') return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.isbnOrSku.toLowerCase().includes(q) ||
        c.barcode.toLowerCase().includes(q) ||
        c.author.toLowerCase().includes(q)
      );
    });
  }, [catalogue, query]);

  const totals = useMemo(() => computeOrderTotals(cart), [cart]);

  const addToCart = (itemId: string) => {
    const itm = catalogue.find((c) => c.id === itemId);
    if (!itm) return;
    const avail = computeTotalAvailableForItem(stock, itemId, branchId).available;
    const existing = cart.find((c) => c.itemId === itemId);
    const nextQty = (existing?.quantity || 0) + 1;
    if (nextQty > avail) {
      notify('Stock limit reached', 'error', `Only ${avail} available in selected branch.`);
      return;
    }
    if (existing) {
      setCart((prev) =>
        prev.map((c) => (c.itemId === itemId ? { ...c, quantity: nextQty } : c))
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          id: generateId('ol'),
          kind: 'item',
          itemId: itm.id,
          quantity: 1,
          reservedQty: 0,
          fulfilledQty: 0,
          unitPrice: itm.price,
          discountPercent: 0,
          taxRate: itm.taxRate,
        },
      ]);
    }
  };

  const handleCheckout = () => {
    if (!cart.length) {
      notify('Cart is empty', 'error');
      return;
    }
    const res = createOrder({
      type: 'counter_pos',
      branchId,
      customerName: customerName.trim() || 'Walk-in Customer',
      customerPhone: customerPhone.trim() || undefined,
      fulfilmentMode: 'counter',
      lines: cart,
      status: 'completed',
      paymentAmount: totals.grandTotal,
      paymentMethod,
      paymentRef: `${paymentMethod.toUpperCase()}-DEMO-${Date.now().toString().slice(-4)}`,
    });
    if (!res.ok || !res.data) {
      notify('Checkout failed', 'error', res.error);
      return;
    }
    notify('Sale completed (demo receipt)', 'success', `${res.data.refCode} · ${formatCurrency(totals.grandTotal)}`);
    setCart([]);
    navigate(`/orders/${res.data.id}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            Fast Counter POS
          </h1>
          <p className="text-xs text-ink-500">
            Rapid ISBN/barcode lookup with instant stock deduction. Payment entries are simulated locally.
          </p>
        </div>
        <select value={branchId} onChange={(e) => { setBranchId(e.target.value); setCart([]); }} className="input-field w-auto py-1.5 text-xs font-medium">
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Item Picker */}
        <div className="lg:col-span-2 space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Scan barcode or search ISBN, title, author…"
              className="input-field pl-9"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[62vh] overflow-y-auto pr-1">
            {items.map((item) => {
              const avail = computeTotalAvailableForItem(stock, item.id, branchId).available;
              return (
                <button
                  key={item.id}
                  onClick={() => addToCart(item.id)}
                  disabled={avail <= 0}
                  className="card-surface p-3 flex items-center gap-3 text-left hover:border-plum-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <BookCoverThumb item={item} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-ink-800 dark:text-ivory-50 truncate">{item.title}</div>
                    <div className="text-[10px] font-mono text-ink-400 truncate">{item.isbnOrSku}</div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs font-bold text-plum-700">{formatCurrency(item.price)}</span>
                      <span className={`text-[10px] font-medium ${avail > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {avail} in stock
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cart & Checkout */}
        <div className="card-surface p-4 flex flex-col h-fit space-y-4 sticky top-20">
          <div className="border-b border-ivory-200 dark:border-[#242D3E] pb-3 space-y-2">
            <h2 className="text-sm font-serif font-bold">Counter Bill ({cart.reduce((s, c) => s + c.quantity, 0)} items)</h2>
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer name"
              className="input-field py-1.5 text-xs"
            />
            <input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Phone (optional)"
              className="input-field py-1.5 text-xs"
            />
          </div>

          <div className="space-y-2.5 max-h-60 overflow-y-auto">
            {cart.length === 0 ? (
              <div className="text-xs text-ink-400 text-center py-6">Click items on the left to add to bill.</div>
            ) : (
              cart.map((line) => {
                const itm = catalogue.find((c) => c.id === line.itemId);
                return (
                  <div key={line.id} className="flex items-start justify-between gap-2 text-xs pb-2 border-b border-ivory-100 dark:border-[#232C3C]">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">{itm?.title}</div>
                      <div className="text-[10px] text-ink-400">{formatCurrency(line.unitPrice)} + {line.taxRate}% GST</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((c) => (c.id === line.id ? { ...c, quantity: c.quantity - 1 } : c))
                              .filter((c) => c.quantity > 0)
                          )
                        }
                        className="p-1 rounded bg-ivory-200 dark:bg-[#242D3E]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-semibold">{line.quantity}</span>
                      <button onClick={() => addToCart(line.itemId)} className="p-1 rounded bg-ivory-200 dark:bg-[#242D3E]">
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => setCart((prev) => prev.filter((c) => c.id !== line.id))}
                        className="p-1 text-rose-500 ml-1"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-1.5 text-xs border-t border-ivory-200 dark:border-[#242D3E] pt-3">
            <div className="flex justify-between text-ink-500"><span>Subtotal</span><span>{formatCurrency(totals.subtotal)}</span></div>
            <div className="flex justify-between text-ink-500"><span>GST / Tax</span><span>{formatCurrency(totals.taxTotal)}</span></div>
            <div className="flex justify-between text-base font-bold text-ink-800 dark:text-ivory-50 pt-1">
              <span>Total</span><span>{formatCurrency(totals.grandTotal)}</span>
            </div>
          </div>

          <div>
            <label className="label-text">Payment Mode (Simulated Local Entry)</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className="input-field py-1.5 text-xs">
              <option value="upi">UPI (Demo)</option>
              <option value="cash">Cash (Demo)</option>
              <option value="card">Card (Demo)</option>
            </select>
          </div>

          <button onClick={handleCheckout} disabled={!cart.length} className="btn-primary w-full py-2.5">
            <CheckCircle2 className="h-4 w-4" /> Complete Sale &amp; Issue Receipt
          </button>
        </div>
      </div>
    </div>
  );
};
