import React from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Edit3, Archive, RotateCcw, Copy, Layers, Warehouse } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { computeAvailableStock, hasPermission } from '../../utils/rules';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { BookCoverThumb, EmptyState } from '../../components/ui/Common';
import { StatusBadge, statusToneFor } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';

export const CatalogueDetailPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  const {
    catalogue,
    publishers,
    branches,
    stock,
    booklists,
    stockMovements,
    activeRole,
    archiveCatalogueItem,
    restoreCatalogueItem,
    addCatalogueItem,
  } = useBookVerseStore();

  const item = catalogue.find((c) => c.id === id);
  if (!item) {
    return (
      <div className="card-surface">
        <EmptyState
          title="Edition not found"
          description="This catalogue record does not exist or may have been cleared."
          action={<Link to="/catalogue" className="btn-secondary">Back to Catalogue</Link>}
        />
      </div>
    );
  }

  const publisher = publishers.find((p) => p.id === item.publisherId);
  const itemStock = stock.filter((s) => s.itemId === item.id);
  const linkedBooklists = booklists.filter((bl) => bl.components.some((c) => c.itemId === item.id));
  const recentMovements = stockMovements.filter((m) => m.itemId === item.id).slice(0, 10);
  const canWrite = hasPermission(activeRole, 'catalogue:write');
  const canArchive = hasPermission(activeRole, 'catalogue:archive');

  const handleDuplicate = () => {
    const res = addCatalogueItem({
      ...item,
      isbnOrSku: `${item.isbnOrSku}-COPY`,
      barcode: '',
      title: `${item.title} (New Edition)`,
      status: 'active',
    });
    if (res.ok && res.data) {
      notify('Edition duplicated', 'success', res.data.refCode);
      navigate(`/catalogue/${res.data.id}/edit`);
    } else {
      notify('Could not duplicate', 'error', res.error);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/catalogue" className="btn-secondary p-2">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-ink-400">{item.refCode}</span>
              <StatusBadge label={item.status} tone={statusToneFor(item.status)} />
            </div>
            <h1 className="text-xl font-serif font-bold text-ink-800 dark:text-ivory-50">
              {item.title}
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canWrite && (
            <>
              <button onClick={handleDuplicate} className="btn-secondary text-xs py-1.5">
                <Copy className="h-3.5 w-3.5" /> Duplicate Edition
              </button>
              <Link to={`/catalogue/${item.id}/edit`} className="btn-primary text-xs py-1.5">
                <Edit3 className="h-3.5 w-3.5" /> Edit
              </Link>
            </>
          )}
          {canArchive && item.status !== 'archived' && (
            <button
              onClick={() => {
                archiveCatalogueItem(item.id);
                notify('Item archived', 'info');
              }}
              className="btn-secondary text-xs py-1.5 text-rose-600"
            >
              <Archive className="h-3.5 w-3.5" /> Archive
            </button>
          )}
          {canArchive && item.status === 'archived' && (
            <button
              onClick={() => {
                restoreCatalogueItem(item.id);
                notify('Item restored', 'success');
              }}
              className="btn-secondary text-xs py-1.5 text-emerald-700"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Restore
            </button>
          )}
        </div>
      </div>

      {/* Main Details Card */}
      <div className="card-surface p-6 grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6">
        <BookCoverThumb item={item} size="lg" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-y-4 gap-x-6 text-xs">
          <div><div className="text-ink-400 uppercase text-[10px]">ISBN / SKU</div><div className="font-mono font-semibold mt-0.5">{item.isbnOrSku}</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">Barcode</div><div className="font-mono mt-0.5">{item.barcode || '—'}</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">Author / Brand</div><div className="font-medium mt-0.5">{item.author}</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">Publisher</div><div className="font-medium mt-0.5">{publisher?.name || '—'}</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">Edition</div><div className="mt-0.5">{item.edition}</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">Format</div><div className="mt-0.5">{item.format}</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">Subject / Grade</div><div className="mt-0.5">{item.subject} · {item.grade}</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">Language</div><div className="mt-0.5">{item.language}</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">MRP Price</div><div className="text-sm font-bold text-ink-800 dark:text-ivory-50 mt-0.5">{formatCurrency(item.price)}</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">Cost Price</div><div className="mt-0.5">{formatCurrency(item.costPrice)}</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">GST Rate</div><div className="mt-0.5">{item.taxRate}%</div></div>
          <div><div className="text-ink-400 uppercase text-[10px]">Reorder Point</div><div className="mt-0.5">{item.reorderPoint} units</div></div>
          {item.stationeryVariant && (
            <div className="col-span-2"><div className="text-ink-400 uppercase text-[10px]">Stationery Variant</div><div className="mt-0.5">{item.stationeryVariant}</div></div>
          )}
        </div>
      </div>

      {/* Stock by Branch & Linked Booklists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card-surface overflow-hidden">
          <div className="px-5 py-3.5 border-b border-ivory-200 dark:border-[#242D3E] flex items-center justify-between">
            <h2 className="text-sm font-semibold font-serif flex items-center gap-2">
              <Warehouse className="h-4 w-4 text-plum-600" /> Branch Stock Breakdown
            </h2>
            <Link to="/stock" className="text-xs text-plum-600 hover:underline">Manage Stock →</Link>
          </div>
          {itemStock.length === 0 ? (
            <div className="p-6 text-xs text-ink-500 text-center">No stock records yet for this edition.</div>
          ) : (
            <table className="w-full text-xs">
              <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 border-b border-ivory-200 dark:border-[#242D3E]">
                <tr>
                  <th className="text-left px-4 py-2">Branch / Bin</th>
                  <th className="text-right px-3 py-2">On Hand</th>
                  <th className="text-right px-3 py-2">Reserved</th>
                  <th className="text-right px-3 py-2">Damaged</th>
                  <th className="text-right px-4 py-2">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                {itemStock.map((s) => {
                  const br = branches.find((b) => b.id === s.branchId);
                  return (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{br?.name}</div>
                        <div className="text-[10px] font-mono text-ink-400">Bin {s.bin}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{s.onHand}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-amber-700">{s.reserved}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-rose-600">{s.damaged}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-bold text-emerald-700">
                        {computeAvailableStock(s)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="card-surface overflow-hidden">
          <div className="px-5 py-3.5 border-b border-ivory-200 dark:border-[#242D3E] flex items-center justify-between">
            <h2 className="text-sm font-semibold font-serif flex items-center gap-2">
              <Layers className="h-4 w-4 text-plum-600" /> Linked School Booklists ({linkedBooklists.length})
            </h2>
            <Link to="/booklists" className="text-xs text-plum-600 hover:underline">All Booklists →</Link>
          </div>
          {linkedBooklists.length === 0 ? (
            <div className="p-6 text-xs text-ink-500 text-center">Not yet included in any school booklist bundle.</div>
          ) : (
            <div className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
              {linkedBooklists.map((bl) => (
                <Link
                  key={bl.id}
                  to={`/booklists/${bl.id}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-ivory-100/60 dark:hover:bg-[#1E2534]"
                >
                  <div>
                    <div className="text-xs font-semibold text-ink-800 dark:text-ivory-100">{bl.title}</div>
                    <div className="text-[11px] text-ink-400">{bl.refCode} · v{bl.version} · {bl.academicYear}</div>
                  </div>
                  <StatusBadge label={bl.status} tone={statusToneFor(bl.status)} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Movement History */}
      <div className="card-surface overflow-hidden">
        <div className="px-5 py-3.5 border-b border-ivory-200 dark:border-[#242D3E]">
          <h2 className="text-sm font-semibold font-serif">Stock Movement History</h2>
        </div>
        {recentMovements.length === 0 ? (
          <div className="p-6 text-xs text-ink-500 text-center">No recorded movements yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 border-b border-ivory-200 dark:border-[#242D3E]">
                <tr>
                  <th className="text-left px-4 py-2">Date</th>
                  <th className="text-left px-4 py-2">Type</th>
                  <th className="text-right px-4 py-2">On-Hand Δ</th>
                  <th className="text-right px-4 py-2">Reserved Δ</th>
                  <th className="text-left px-4 py-2">Reference &amp; Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                {recentMovements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 text-ink-500 whitespace-nowrap">{formatDateTime(m.createdAt)}</td>
                    <td className="px-4 py-2.5"><StatusBadge label={m.type} tone="ink" /></td>
                    <td className={`px-4 py-2.5 text-right font-mono font-semibold ${m.quantityDelta > 0 ? 'text-emerald-700' : m.quantityDelta < 0 ? 'text-rose-600' : 'text-ink-400'}`}>
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-amber-700">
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
        )}
      </div>
    </div>
  );
};
