import React, { useState, useMemo } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Save } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { useToast } from '../../components/ui/Toast';
import { formatCurrency } from '../../utils/format';
import { BooklistComponent, BooklistStatus } from '../../types/domain';

export const BooklistFormPage: React.FC = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { notify } = useToast();

  const { booklists, schools, catalogue, settings, addBooklist, updateBooklist } = useBookVerseStore();
  const existing = id ? booklists.find((b) => b.id === id) : undefined;

  const [schoolId, setSchoolId] = useState(existing?.schoolId || schools[0]?.id || '');
  const [academicYear, setAcademicYear] = useState(existing?.academicYear || '2026-27');
  const [className, setClassName] = useState(existing?.className || 'Class 10');
  const [subject, setSubject] = useState(existing?.subject || 'Full Core Pack');
  const [title, setTitle] = useState(existing?.title || '');
  const [bundlePrice, setBundlePrice] = useState(String(existing?.bundlePrice ?? 0));
  const [allowPartialFulfilment, setAllowPartialFulfilment] = useState(
    existing?.allowPartialFulfilment ?? settings.rules.allowPartialBundleDefault
  );
  const [status, setStatus] = useState<BooklistStatus>(existing?.status || 'draft');
  const [notes, setNotes] = useState(existing?.notes || '');
  const [components, setComponents] = useState<BooklistComponent[]>(
    existing?.components || []
  );
  const [createNewVersion, setCreateNewVersion] = useState(true);
  const [revisionSummary, setRevisionSummary] = useState('');
  const [selectedAddItem, setSelectedAddItem] = useState('');

  const activeCatalogue = useMemo(
    () => catalogue.filter((c) => c.status !== 'archived'),
    [catalogue]
  );

  const componentSum = useMemo(
    () => components.reduce((sum, c) => sum + c.unitPriceSnapshot * c.quantity, 0),
    [components]
  );

  const addComponent = () => {
    const itm = activeCatalogue.find((c) => c.id === selectedAddItem);
    if (!itm) return;
    if (components.some((c) => c.itemId === itm.id)) {
      notify('Item already in bundle', 'info');
      return;
    }
    setComponents((prev) => [
      ...prev,
      { itemId: itm.id, quantity: 1, mandatory: true, unitPriceSnapshot: itm.price },
    ]);
    setSelectedAddItem('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !components.length) {
      notify('Missing required info', 'error', 'Enter a bundle title and add at least one book/SKU component.');
      return;
    }
    const priceNum = Number(bundlePrice) >= 0 ? Number(bundlePrice) : componentSum;

    if (isEdit && id) {
      const res = updateBooklist(
        id,
        {
          schoolId,
          academicYear,
          className,
          subject,
          title: title.trim(),
          bundlePrice: priceNum,
          allowPartialFulfilment,
          status,
          notes,
          components,
        },
        createNewVersion,
        revisionSummary || 'Updated bundle components / pricing'
      );
      if (res.ok) {
        notify('Booklist saved', 'success', createNewVersion ? 'New revision recorded.' : 'Updated in place.');
        navigate(`/booklists/${id}`);
      }
    } else {
      const res = addBooklist({
        schoolId,
        academicYear,
        className,
        subject,
        title: title.trim(),
        bundlePrice: priceNum,
        allowPartialFulfilment,
        status,
        notes,
        components,
      });
      if (res.ok && res.data) {
        notify('Booklist created', 'success', res.data.refCode);
        navigate(`/booklists/${res.data.id}`);
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Link to={isEdit && id ? `/booklists/${id}` : '/booklists'} className="btn-secondary p-2">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-serif font-bold text-ink-800 dark:text-ivory-50">
            {isEdit ? `Edit ${existing?.refCode} (v${existing?.version})` : 'Build School Booklist Bundle'}
          </h1>
          <p className="text-xs text-ink-500">Component price snapshots preserve historical bundle value.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="card-surface p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label-text">Bundle Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Vidya Mandir — Class 9 Science & Math Pack"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">School Alias</label>
            <select value={schoolId} onChange={(e) => setSchoolId(e.target.value)} className="input-field">
              {schools.map((s) => (
                <option key={s.id} value={s.id}>{s.alias}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Academic Year</label>
            <input value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-text">Class</label>
            <select value={className} onChange={(e) => setClassName(e.target.value)} className="input-field">
              {settings.dictionaries.grades.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Subject / Pack Label</label>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-text">Bundle Price (₹)</label>
            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                step="0.01"
                value={bundlePrice}
                onChange={(e) => setBundlePrice(e.target.value)}
                className="input-field"
              />
              <button
                type="button"
                onClick={() => setBundlePrice(String(Math.round(componentSum)))}
                className="btn-secondary text-[11px] whitespace-nowrap px-2.5"
              >
                Use Sum
              </button>
            </div>
          </div>
          <div>
            <label className="label-text">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as BooklistStatus)} className="input-field">
              <option value="draft">Draft</option>
              <option value="review">In Review</option>
              <option value="approved">Approved</option>
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 pt-1">
            <input
              id="partial-fulfil"
              type="checkbox"
              checked={allowPartialFulfilment}
              onChange={(e) => setAllowPartialFulfilment(e.target.checked)}
              className="rounded border-ivory-300 text-plum-600 focus:ring-plum-500"
            />
            <label htmlFor="partial-fulfil" className="text-xs text-ink-700 dark:text-ivory-200">
              Allow partial bundle fulfilment (skip optional or short-stock items without double deduction)
            </label>
          </div>
        </div>

        {/* Component Builder */}
        <div className="card-surface p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold font-serif">Bundle Components ({components.length})</h2>
              <p className="text-xs text-ink-500">Component MRP Sum: <strong>{formatCurrency(componentSum)}</strong></p>
            </div>
            <div className="flex gap-2">
              <select
                value={selectedAddItem}
                onChange={(e) => setSelectedAddItem(e.target.value)}
                className="input-field w-64 py-1.5 text-xs"
              >
                <option value="">Select book or stationery SKU…</option>
                {activeCatalogue.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.refCode} — {c.title} ({formatCurrency(c.price)})
                  </option>
                ))}
              </select>
              <button type="button" onClick={addComponent} className="btn-secondary text-xs py-1.5">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>

          {components.length === 0 ? (
            <div className="p-6 text-center text-xs text-ink-500 border border-dashed border-ivory-300 rounded-lg">
              No components added yet. Pick books or stationery from the dropdown above.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 border-b border-ivory-200">
                  <tr>
                    <th className="text-left px-3 py-2">Book / SKU</th>
                    <th className="text-center px-3 py-2 w-24">Qty</th>
                    <th className="text-center px-3 py-2 w-28">Mandatory</th>
                    <th className="text-right px-3 py-2">Unit Snapshot</th>
                    <th className="text-right px-3 py-2 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                  {components.map((comp, idx) => {
                    const itm = catalogue.find((c) => c.id === comp.itemId);
                    return (
                      <tr key={comp.itemId}>
                        <td className="px-3 py-2.5">
                          <div className="font-medium">{itm?.title || comp.itemId}</div>
                          <div className="text-[10px] font-mono text-ink-400">{itm?.isbnOrSku} · {itm?.edition}</div>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="number"
                            min="1"
                            value={comp.quantity}
                            onChange={(e) => {
                              const q = Math.max(1, Number(e.target.value) || 1);
                              setComponents((prev) =>
                                prev.map((c, i) => (i === idx ? { ...c, quantity: q } : c))
                              );
                            }}
                            className="input-field py-1 px-2 text-center w-16 mx-auto"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={comp.mandatory}
                            onChange={(e) => {
                              setComponents((prev) =>
                                prev.map((c, i) =>
                                  i === idx ? { ...c, mandatory: e.target.checked } : c
                                )
                              );
                            }}
                            className="rounded border-ivory-300 text-plum-600"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatCurrency(comp.unitPriceSnapshot * comp.quantity)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setComponents((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-ink-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card-surface p-5 space-y-3">
          {isEdit && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pb-3 border-b border-ivory-200 dark:border-[#242D3E]">
              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={createNewVersion}
                  onChange={(e) => setCreateNewVersion(e.target.checked)}
                  className="rounded text-plum-600"
                />
                Save as new revision (v{(existing?.version || 1) + 1})
              </label>
              {createNewVersion && (
                <input
                  value={revisionSummary}
                  onChange={(e) => setRevisionSummary(e.target.value)}
                  placeholder="Revision note (e.g. Updated Math edition)"
                  className="input-field py-1.5 text-xs flex-1"
                />
              )}
            </div>
          )}
          <div>
            <label className="label-text">Coordinator Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Link to={isEdit && id ? `/booklists/${id}` : '/booklists'} className="btn-secondary">
              Cancel
            </Link>
            <button type="submit" className="btn-primary">
              <Save className="h-4 w-4" /> {isEdit ? 'Save Booklist' : 'Create Booklist'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
