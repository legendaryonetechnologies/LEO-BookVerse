import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { useToast } from '../../components/ui/Toast';
import { BookCoverThumb } from '../../components/ui/Common';
import { ItemKind, ItemStatus } from '../../types/domain';

const COVER_COLORS = ['#1C3144', '#6B2D5C', '#2C5675', '#7A3E48', '#3B5249', '#56234A', '#6E4C1E', '#3E2C4D'];

export const CatalogueFormPage: React.FC = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { notify } = useToast();

  const {
    catalogue,
    publishers,
    branches,
    settings,
    addCatalogueItem,
    updateCatalogueItem,
  } = useBookVerseStore();

  const existing = id ? catalogue.find((c) => c.id === id) : undefined;

  const [kind, setKind] = useState<ItemKind>(existing?.kind || 'book');
  const [isbnOrSku, setIsbnOrSku] = useState(existing?.isbnOrSku || '');
  const [barcode, setBarcode] = useState(existing?.barcode || '');
  const [title, setTitle] = useState(existing?.title || '');
  const [author, setAuthor] = useState(existing?.author || '');
  const [publisherId, setPublisherId] = useState(existing?.publisherId || publishers[0]?.id || '');
  const [edition, setEdition] = useState(existing?.edition || '2026 Edition');
  const [language, setLanguage] = useState(existing?.language || 'English');
  const [subject, setSubject] = useState(existing?.subject || 'Mathematics');
  const [grade, setGrade] = useState(existing?.grade || 'Class 10');
  const [stationeryVariant, setStationeryVariant] = useState(existing?.stationeryVariant || '');
  const [format, setFormat] = useState(existing?.format || 'Paperback');
  const [coverColor, setCoverColor] = useState(existing?.coverColor || COVER_COLORS[0]);
  const [coverPreview, setCoverPreview] = useState(existing?.coverPreview || '');
  const [price, setPrice] = useState(String(existing?.price ?? 250));
  const [costPrice, setCostPrice] = useState(String(existing?.costPrice ?? 180));
  const [taxRate, setTaxRate] = useState(
    String(existing?.taxRate ?? (kind === 'book' ? settings.rules.defaultBookTaxRate : settings.rules.defaultStationeryTaxRate))
  );
  const [reorderPoint, setReorderPoint] = useState(String(existing?.reorderPoint ?? 20));
  const [status, setStatus] = useState<ItemStatus>(existing?.status || 'active');
  const [initialBranchId, setInitialBranchId] = useState(settings.defaultBranchId);
  const [initialQty, setInitialQty] = useState('0');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) {
      setTaxRate(
        String(
          kind === 'book'
            ? settings.rules.defaultBookTaxRate
            : settings.rules.defaultStationeryTaxRate
        )
      );
    }
  }, [kind, isEdit, settings.rules]);

  const handleCoverUpload = (file?: File) => {
    if (!file) return;
    if (file.size > 1_000_000) {
      notify('Image too large', 'error', 'Keep cover preview under 1 MB for browser storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => setCoverPreview(String(e.target?.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isbnOrSku.trim() || !title.trim() || !author.trim()) {
      setError('ISBN/SKU, Title, and Author/Brand are required.');
      return;
    }
    const priceNum = Number(price);
    const costNum = Number(costPrice);
    const taxNum = Number(taxRate);
    const rpNum = Number(reorderPoint);
    if (priceNum < 0 || costNum < 0 || taxNum < 0 || rpNum < 0) {
      setError('Prices, tax rate, and reorder point must be non-negative.');
      return;
    }

    const payload = {
      kind,
      isbnOrSku: isbnOrSku.trim(),
      barcode: barcode.trim() || isbnOrSku.replace(/\D/g, ''),
      title: title.trim(),
      author: author.trim(),
      publisherId,
      edition: edition.trim() || '1st Ed.',
      language,
      subject,
      grade,
      stationeryVariant: kind === 'stationery' ? stationeryVariant.trim() : undefined,
      format,
      coverColor,
      coverPreview: coverPreview || undefined,
      price: priceNum,
      costPrice: costNum,
      taxRate: taxNum,
      reorderPoint: rpNum,
      status,
    };

    if (isEdit && id) {
      const res = updateCatalogueItem(id, payload);
      if (!res.ok) {
        setError(res.error || 'Failed to update item.');
        return;
      }
      notify('Edition updated', 'success', payload.title);
      navigate(`/catalogue/${id}`);
    } else {
      const res = addCatalogueItem(payload, initialBranchId, Math.max(0, Number(initialQty) || 0));
      if (!res.ok || !res.data) {
        setError(res.error || 'Failed to add item.');
        return;
      }
      notify('Edition added to catalogue', 'success', `${res.data.refCode} · ${payload.title}`);
      navigate(`/catalogue/${res.data.id}`);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Link to={isEdit && id ? `/catalogue/${id}` : '/catalogue'} className="btn-secondary p-2">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            {isEdit ? `Edit ${existing?.refCode || 'Edition'}` : 'Add New Book Edition or Stationery SKU'}
          </h1>
          <p className="text-xs text-ink-500 dark:text-ivory-300">
            Unique ISBN/SKU enforced; prices stored in INR.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 card-surface p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Category</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ItemKind)}
                className="input-field"
              >
                <option value="book">Book / Textbook Edition</option>
                <option value="stationery">Stationery / School Supply</option>
              </select>
            </div>
            <div>
              <label className="label-text">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ItemStatus)}
                className="input-field"
              >
                <option value="active">Active</option>
                <option value="discontinued">Discontinued</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <label className="label-text">ISBN or SKU *</label>
              <input
                required
                value={isbnOrSku}
                onChange={(e) => setIsbnOrSku(e.target.value)}
                placeholder="978-93-5501-XXX-X"
                className="input-field font-mono"
              />
            </div>
            <div>
              <label className="label-text">Barcode (EAN-13)</label>
              <input
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Auto-derived if blank"
                className="input-field font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-text">Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Foundations of Mathematics — Class 10"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Author / Brand *</label>
              <input
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Publisher / Supplier</label>
              <select
                value={publisherId}
                onChange={(e) => setPublisherId(e.target.value)}
                className="input-field"
              >
                {publishers.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Edition / Pack Label</label>
              <input
                value={edition}
                onChange={(e) => setEdition(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="input-field"
              >
                {settings.dictionaries.formats.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Subject</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="input-field"
              >
                {settings.dictionaries.subjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Grade</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="input-field"
              >
                {settings.dictionaries.grades.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="input-field"
              >
                {settings.dictionaries.languages.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            {kind === 'stationery' && (
              <div>
                <label className="label-text">Stationery Variant</label>
                <input
                  value={stationeryVariant}
                  onChange={(e) => setStationeryVariant(e.target.value)}
                  placeholder="e.g. A4 Ruled, 70 GSM"
                  className="input-field"
                />
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-ivory-200 dark:border-[#242D3E] grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="label-text">MRP Price (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Cost Rate (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">GST (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="28"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Reorder Point</label>
              <input
                type="number"
                min="0"
                value={reorderPoint}
                onChange={(e) => setReorderPoint(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          {!isEdit && (
            <div className="pt-3 border-t border-ivory-200 dark:border-[#242D3E] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-text">Opening Stock Branch</label>
                <select
                  value={initialBranchId}
                  onChange={(e) => setInitialBranchId(e.target.value)}
                  className="input-field"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Opening On-Hand Qty</label>
                <input
                  type="number"
                  min="0"
                  value={initialQty}
                  onChange={(e) => setInitialQty(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Link to={isEdit && id ? `/catalogue/${id}` : '/catalogue'} className="btn-secondary">
              Cancel
            </Link>
            <button type="submit" className="btn-primary">
              <Save className="h-4 w-4" /> {isEdit ? 'Save Changes' : 'Create Edition'}
            </button>
          </div>
        </div>

        {/* Cover Preview Card */}
        <div className="card-surface p-5 space-y-4 h-fit">
          <h2 className="text-sm font-semibold font-serif text-ink-800 dark:text-ivory-50">
            Cover Preview
          </h2>
          <div className="flex justify-center py-3 bg-ivory-50 dark:bg-[#121721] rounded-xl border border-ivory-200 dark:border-[#252E3E]">
            <BookCoverThumb
              item={{
                title: title || 'Untitled Edition',
                coverColor,
                coverPreview,
                edition,
                kind,
              }}
              size="lg"
            />
          </div>
          <div>
            <label className="label-text">Spine / Cover Color</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {COVER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCoverColor(c)}
                  style={{ backgroundColor: c }}
                  className={`h-6 w-6 rounded-full border-2 ${coverColor === c ? 'border-plum-500 scale-110' : 'border-white shadow'}`}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>
          <div>
            <label className="label-text">Local Cover Image (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleCoverUpload(e.target.files?.[0])}
              className="block w-full text-xs text-ink-500 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-md file:border-0 file:bg-ivory-200 file:text-ink-700"
            />
            {coverPreview && (
              <button
                type="button"
                onClick={() => setCoverPreview('')}
                className="text-[11px] text-rose-600 hover:underline mt-1"
              >
                Remove image
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
