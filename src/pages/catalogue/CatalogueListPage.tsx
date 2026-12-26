import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Barcode,
  Download,
  Upload,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { computeTotalAvailableForItem, hasPermission } from '../../utils/rules';
import { formatCurrency } from '../../utils/format';
import { exportToCSV, exportToExcel, parseSpreadsheetFile } from '../../utils/export';
import { BookCoverThumb, EmptyState } from '../../components/ui/Common';
import { StatusBadge, statusToneFor } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { ItemKind } from '../../types/domain';

export const CatalogueListPage: React.FC = () => {
  const navigate = useNavigate();
  const { notify } = useToast();
  const {
    catalogue,
    publishers,
    stock,
    settings,
    activeRole,
    archiveCatalogueItem,
    restoreCatalogueItem,
    bulkImportCatalogue,
  } = useBookVerseStore();

  const [view, setView] = useState<'gallery' | 'table'>('gallery');
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ItemKind>('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [sortBy, setSortBy] = useState<'title' | 'price_asc' | 'price_desc' | 'stock'>('title');
  const [barcodeModal, setBarcodeModal] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [importModal, setImportModal] = useState(false);
  const [importPreview, setImportPreview] = useState<Array<Record<string, string>>>([]);

  const canWrite = hasPermission(activeRole, 'catalogue:write');
  const canArchive = hasPermission(activeRole, 'catalogue:archive');

  const publisherMap = useMemo(
    () => new Map(publishers.map((p) => [p.id, p.name])),
    [publishers]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = catalogue.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (subjectFilter !== 'all' && item.subject !== subjectFilter) return false;
      if (gradeFilter !== 'all' && item.grade !== gradeFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.isbnOrSku.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        item.refCode.toLowerCase().includes(q) ||
        item.barcode.toLowerCase().includes(q) ||
        (publisherMap.get(item.publisherId) || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'stock') {
        return (
          computeTotalAvailableForItem(stock, b.id).available -
          computeTotalAvailableForItem(stock, a.id).available
        );
      }
      return a.title.localeCompare(b.title);
    });
  }, [catalogue, kindFilter, subjectFilter, gradeFilter, statusFilter, query, sortBy, stock, publisherMap]);

  const handleBarcodeLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = barcodeInput.trim().toLowerCase();
    const found = catalogue.find(
      (c) =>
        c.barcode.toLowerCase() === clean ||
        c.isbnOrSku.replace(/-/g, '').toLowerCase() === clean.replace(/-/g, '') ||
        c.refCode.toLowerCase() === clean
    );
    if (found) {
      setBarcodeModal(false);
      setBarcodeInput('');
      navigate(`/catalogue/${found.id}`);
    } else {
      notify('No matching ISBN or barcode found', 'error', `Searched: ${barcodeInput}`);
    }
  };

  const handleExport = (type: 'csv' | 'xlsx') => {
    const rows = filtered.map((c) => {
      const totals = computeTotalAvailableForItem(stock, c.id);
      return {
        Ref: c.refCode,
        Kind: c.kind,
        ISBN_SKU: c.isbnOrSku,
        Title: c.title,
        Author: c.author,
        Publisher: publisherMap.get(c.publisherId) || c.publisherId,
        Edition: c.edition,
        Language: c.language,
        Subject: c.subject,
        Grade: c.grade,
        Format: c.format,
        Price_INR: c.price,
        GST_Percent: c.taxRate,
        Available_Stock: totals.available,
        Reserved_Stock: totals.reserved,
        Status: c.status,
      };
    });
    if (type === 'csv') exportToCSV(rows, 'leo-bookverse-catalogue.csv');
    else exportToExcel(rows, 'leo-bookverse-catalogue.xlsx', 'Catalogue');
    notify(`Exported ${rows.length} catalogue items (${type.toUpperCase()})`, 'success');
  };

  const handleImportFile = async (file?: File) => {
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      setImportPreview(rows.slice(0, 20));
    } catch {
      notify('Could not read file', 'error', 'Upload a valid CSV or Excel (.xlsx) file.');
    }
  };

  const confirmImport = () => {
    const defaultPub = publishers[0]?.id || 'pub-kaveri';
    const mapped = importPreview
      .filter((r) => (r.ISBN_SKU || r.isbnOrSku) && (r.Title || r.title))
      .map((r) => ({
        kind: ((r.Kind || r.kind || 'book').toLowerCase() === 'stationery'
          ? 'stationery'
          : 'book') as ItemKind,
        isbnOrSku: r.ISBN_SKU || r.isbnOrSku,
        barcode: (r.Barcode || r.ISBN_SKU || r.isbnOrSku || '').replace(/\D/g, ''),
        title: r.Title || r.title,
        author: r.Author || r.author || 'Unknown Author',
        publisherId: defaultPub,
        edition: r.Edition || r.edition || '1st Ed.',
        language: r.Language || r.language || 'English',
        subject: r.Subject || r.subject || 'General Stationery',
        grade: r.Grade || r.grade || 'All Grades',
        format: r.Format || r.format || 'Paperback',
        coverColor: '#1C3144',
        price: Number(r.Price_INR || r.price || 100) || 100,
        costPrice: Number(r.Cost_INR || r.costPrice || 70) || 70,
        taxRate: Number(r.GST_Percent || r.taxRate || 0) || 0,
        reorderPoint: 15,
        status: 'active' as const,
      }));
    const res = bulkImportCatalogue(mapped);
    if (res.ok && res.data) {
      notify('Catalogue import complete', 'success', `Added ${res.data.added}, skipped ${res.data.skipped} duplicate(s).`);
      setImportModal(false);
      setImportPreview([]);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            Book &amp; Stationery Catalogue
          </h1>
          <p className="text-sm text-ink-500 dark:text-ivory-300 mt-0.5">
            {catalogue.length} total editions &amp; SKUs across textbooks, readers, and school stationery
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setBarcodeModal(true)} className="btn-secondary text-xs py-1.5">
            <Barcode className="h-3.5 w-3.5" /> Manual Barcode
          </button>
          <button onClick={() => handleExport('csv')} className="btn-secondary text-xs py-1.5">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button onClick={() => handleExport('xlsx')} className="btn-secondary text-xs py-1.5">
            <Download className="h-3.5 w-3.5" /> Excel
          </button>
          {canWrite && (
            <>
              <button onClick={() => setImportModal(true)} className="btn-secondary text-xs py-1.5">
                <Upload className="h-3.5 w-3.5" /> Import
              </button>
              <Link to="/catalogue/new" className="btn-primary text-xs py-1.5">
                <Plus className="h-3.5 w-3.5" /> Add Edition / SKU
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="card-surface p-3.5 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exact ISBN, SKU, title, author, publisher…"
            className="input-field pl-9 py-1.5 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as 'all' | ItemKind)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="all">Books &amp; Stationery</option>
            <option value="book">Books Only</option>
            <option value="stationery">Stationery Only</option>
          </select>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="all">All Subjects</option>
            {settings.dictionaries.subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="all">All Grades</option>
            {settings.dictionaries.grades.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="active">Active</option>
            <option value="discontinued">Discontinued</option>
            <option value="archived">Archived</option>
            <option value="all">All Statuses</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="title">Sort: Title</option>
            <option value="price_asc">Price: Low → High</option>
            <option value="price_desc">Price: High → Low</option>
            <option value="stock">Stock: High → Low</option>
          </select>
          <div className="flex rounded-lg border border-ivory-300 dark:border-[#2F3A4D] overflow-hidden">
            <button
              onClick={() => setView('gallery')}
              className={`p-1.5 ${view === 'gallery' ? 'bg-plum-600 text-white' : 'bg-white dark:bg-[#171C26] text-ink-500'}`}
              title="Cover gallery view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setView('table')}
              className={`p-1.5 ${view === 'table' ? 'bg-plum-600 text-white' : 'bg-white dark:bg-[#171C26] text-ink-500'}`}
              title="Table view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="card-surface">
          <EmptyState
            title="No catalogue records match your filters"
            description="Try clearing the search query or switching status filter to All Statuses."
            action={
              <button
                onClick={() => {
                  setQuery('');
                  setKindFilter('all');
                  setSubjectFilter('all');
                  setGradeFilter('all');
                  setStatusFilter('all');
                }}
                className="btn-secondary text-xs"
              >
                Reset filters
              </button>
            }
          />
        </div>
      ) : view === 'gallery' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((item) => {
            const totals = computeTotalAvailableForItem(stock, item.id);
            const low = totals.available <= item.reorderPoint && item.status === 'active';
            return (
              <Link
                key={item.id}
                to={`/catalogue/${item.id}`}
                className="card-surface p-4 flex flex-col gap-3 hover:border-plum-300 dark:hover:border-plum-700 transition-colors group"
              >
                <div className="flex gap-3">
                  <BookCoverThumb item={item} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-mono text-ink-400">{item.refCode}</span>
                      <StatusBadge label={item.status} tone={statusToneFor(item.status)} />
                    </div>
                    <h3 className="text-sm font-serif font-semibold text-ink-800 dark:text-ivory-50 leading-snug mt-1 line-clamp-2 group-hover:text-plum-700 dark:group-hover:text-plum-300">
                      {item.title}
                    </h3>
                    <div className="text-[11px] text-ink-500 dark:text-ivory-300 truncate mt-0.5">
                      {item.author}
                    </div>
                    <div className="text-[10px] font-mono text-ink-400 truncate mt-1">
                      {item.isbnOrSku}
                    </div>
                  </div>
                </div>
                <div className="pt-2.5 border-t border-ivory-200 dark:border-[#242D3E] flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-ink-800 dark:text-ivory-50 tabular-nums">
                      {formatCurrency(item.price)}
                    </div>
                    <div className="text-[10px] text-ink-400">
                      {item.edition} · {item.grade}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`font-semibold tabular-nums ${low ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                      {totals.available} avail
                    </div>
                    <div className="text-[10px] text-ink-400">{totals.reserved} reserved</div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-ivory-50 dark:bg-[#131822] text-[11px] uppercase tracking-wider text-ink-500 dark:text-ivory-300 border-b border-ivory-200 dark:border-[#242D3E]">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Ref / ISBN</th>
                  <th className="text-left px-4 py-3 font-semibold">Title &amp; Author</th>
                  <th className="text-left px-4 py-3 font-semibold">Publisher</th>
                  <th className="text-left px-4 py-3 font-semibold">Edition / Lang</th>
                  <th className="text-right px-4 py-3 font-semibold">Price</th>
                  <th className="text-right px-4 py-3 font-semibold">Avail / Res</th>
                  <th className="text-left px-4 py-3 font-semibold">Status</th>
                  <th className="text-right px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                {filtered.map((item) => {
                  const totals = computeTotalAvailableForItem(stock, item.id);
                  return (
                    <tr key={item.id} className="hover:bg-ivory-100/60 dark:hover:bg-[#1D2433]">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-ink-700 dark:text-ivory-100">{item.refCode}</div>
                        <div className="font-mono text-[11px] text-ink-400">{item.isbnOrSku}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/catalogue/${item.id}`} className="font-medium text-xs text-ink-800 dark:text-ivory-50 hover:text-plum-700 hover:underline">
                          {item.title}
                        </Link>
                        <div className="text-[11px] text-ink-500">{item.author}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-600 dark:text-ivory-200">
                        {publisherMap.get(item.publisherId) || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-600 dark:text-ivory-200">
                        <div>{item.edition}</div>
                        <div className="text-[10px] text-ink-400">{item.language} · {item.grade}</div>
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                        {formatCurrency(item.price)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">{totals.available}</span>
                        <span className="text-ink-400"> / {totals.reserved}</span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge label={item.status} tone={statusToneFor(item.status)} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Link to={`/catalogue/${item.id}`} className="text-xs font-medium text-plum-600 hover:underline mr-2">
                          View
                        </Link>
                        {canArchive && item.status !== 'archived' && (
                          <button
                            onClick={() => {
                              archiveCatalogueItem(item.id);
                              notify('Item archived', 'info', item.title);
                            }}
                            className="text-ink-400 hover:text-rose-600 inline-flex items-center"
                            title="Archive item"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canArchive && item.status === 'archived' && (
                          <button
                            onClick={() => {
                              restoreCatalogueItem(item.id);
                              notify('Item restored', 'success', item.title);
                            }}
                            className="text-ink-400 hover:text-emerald-600 inline-flex items-center"
                            title="Restore item"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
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

      {/* Manual Barcode Entry Modal */}
      <Modal
        open={barcodeModal}
        onClose={() => setBarcodeModal(false)}
        title="Manual Barcode / ISBN Lookup"
        subtitle="Enter an exact ISBN-13, EAN barcode, or internal ref code to jump straight to the edition."
        size="sm"
      >
        <form onSubmit={handleBarcodeLookup} className="space-y-4">
          <div>
            <label className="label-text">Barcode / ISBN / Ref Code</label>
            <input
              autoFocus
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="e.g. 9789355011014 or BK-1001"
              className="input-field font-mono"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBarcodeModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Find Edition
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV/Excel Import Modal */}
      <Modal
        open={importModal}
        onClose={() => setImportModal(false)}
        title="Import Catalogue (CSV / Excel)"
        subtitle="Columns supported: ISBN_SKU, Title, Author, Edition, Language, Subject, Grade, Format, Price_INR, GST_Percent"
        size="lg"
        footer={
          <>
            <button onClick={() => setImportModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button
              onClick={confirmImport}
              disabled={!importPreview.length}
              className="btn-primary"
            >
              Import {importPreview.length} Previewed Row(s)
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={(e) => handleImportFile(e.target.files?.[0])}
            className="block w-full text-xs text-ink-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-plum-50 file:text-plum-700 file:font-medium hover:file:bg-plum-100"
          />
          {importPreview.length > 0 && (
            <div className="border border-ivory-300 rounded-lg overflow-x-auto max-h-60">
              <table className="w-full text-xs">
                <thead className="bg-ivory-50 border-b border-ivory-200">
                  <tr>
                    <th className="p-2 text-left">ISBN / SKU</th>
                    <th className="p-2 text-left">Title</th>
                    <th className="p-2 text-left">Author</th>
                    <th className="p-2 text-right">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200">
                  {importPreview.map((r, i) => (
                    <tr key={i}>
                      <td className="p-2 font-mono">{r.ISBN_SKU || r.isbnOrSku || '—'}</td>
                      <td className="p-2">{r.Title || r.title || '—'}</td>
                      <td className="p-2">{r.Author || r.author || '—'}</td>
                      <td className="p-2 text-right">{r.Price_INR || r.price || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
