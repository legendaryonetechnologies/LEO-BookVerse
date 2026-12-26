import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Info, Truck } from 'lucide-react';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { computeProjectedDemand, computeTotalAvailableForItem } from '../../utils/rules';
import { useToast } from '../../components/ui/Toast';
import { useNavigate } from 'react-router-dom';

export const SeasonalPlanningPage: React.FC = () => {
  const navigate = useNavigate();
  const { notify } = useToast();
  const {
    seasonalPlans,
    catalogue,
    schools,
    stock,
    settings,
    upsertSeasonalPlan,
    createPurchaseOrder,
  } = useBookVerseStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [overrideVal, setOverrideVal] = useState('');

  const rows = useMemo(() => {
    return seasonalPlans.map((sp) => {
      const itm = catalogue.find((c) => c.id === sp.itemId);
      const sch = schools.find((s) => s.id === sp.schoolId);
      const proj = computeProjectedDemand(sp);
      const curAvail = computeTotalAvailableForItem(stock, sp.itemId).available;
      const gap = Math.max(0, proj.finalProjected - curAvail);
      return { sp, itm, sch, proj, curAvail, gap };
    });
  }, [seasonalPlans, catalogue, schools, stock]);

  const chartData = rows.map((r) => ({
    name: r.itm?.refCode || r.sp.itemId,
    Previous: r.sp.prevYearDemand,
    Projected: r.proj.finalProjected,
    Available: r.curAvail,
  }));

  const saveOverride = (spId: string) => {
    const existing = seasonalPlans.find((s) => s.id === spId);
    if (!existing) return;
    const val = overrideVal.trim() === '' ? undefined : Math.max(0, Number(overrideVal) || 0);
    upsertSeasonalPlan({ ...existing, manualOverrideQty: val });
    setEditingId(null);
    notify('Demand override saved', 'success');
  };

  const generateDraftPO = (r: (typeof rows)[number]) => {
    if (!r.itm || r.gap <= 0) return;
    const expected = new Date();
    expected.setDate(expected.getDate() + 10);
    const res = createPurchaseOrder({
      publisherId: r.itm.publisherId,
      branchId: settings.defaultBranchId,
      requestRef: `SEASON-${r.sp.academicYear}`,
      expectedDate: expected.toISOString().slice(0, 10),
      notes: `Generated from seasonal demand gap (${r.proj.formulaLabel})`,
      lines: [
        {
          itemId: r.itm.id,
          orderedQty: r.gap,
          unitRate: r.itm.costPrice,
          taxRate: r.itm.taxRate,
        },
      ],
    });
    if (res.ok && res.data) {
      notify('Purchase Order raised for shortfall', 'success', `${res.data.refCode} · ${r.gap} units`);
      navigate(`/purchasing/${res.data.id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50">
          Seasonal Demand Planning
        </h1>
        <p className="text-sm text-ink-500 dark:text-ivory-300 mt-0.5">
          Transparent rule-based comparison vs previous academic year. Human review &amp; override supported.
        </p>
      </div>

      <div className="p-3.5 rounded-xl bg-ink-50 dark:bg-ink-900/40 border border-ink-200 dark:border-ink-700 flex items-start gap-2.5 text-xs text-ink-700 dark:text-ivory-200">
        <Info className="h-4 w-4 text-plum-600 shrink-0 mt-0.5" />
        <div>
          <strong>Rule-based formula (not AI):</strong> Projected Demand ={' '}
          <code className="font-mono bg-white dark:bg-[#1A2130] px-1.5 py-0.5 rounded border border-ivory-300">
            ceil(PreviousYear × (1 + Growth%)) + SafetyBuffer
          </code>
          . Use the Override column to adjust any projection manually before raising a publisher order.
        </div>
      </div>

      <div className="card-surface p-5">
        <h2 className="text-sm font-serif font-semibold mb-3">
          Previous Year vs Projected Demand vs Available Stock
        </h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4E7A9C' }} />
              <YAxis tick={{ fontSize: 11, fill: '#4E7A9C' }} />
              <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Previous" fill="#7FA3BE" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Projected" fill="#6B2D5C" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Available" fill="#1C3144" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-ivory-50 dark:bg-[#131822] text-ink-500 uppercase tracking-wider text-[10px] border-b border-ivory-200">
              <tr>
                <th className="text-left px-4 py-3">School / Edition</th>
                <th className="text-right px-3 py-3">Prev Year</th>
                <th className="text-left px-3 py-3">Rule Formula</th>
                <th className="text-right px-3 py-3">Projected (Final)</th>
                <th className="text-right px-3 py-3">Available</th>
                <th className="text-right px-3 py-3">Reorder Gap</th>
                <th className="text-right px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
              {rows.map((r) => (
                <tr key={r.sp.id}>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{r.itm?.title || r.sp.itemId}</div>
                    <div className="text-[10px] text-ink-400">
                      {r.sch?.alias} · {r.sp.className} · {r.sp.academicYear}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{r.sp.prevYearDemand}</td>
                  <td className="px-3 py-3 font-mono text-[10px] text-ink-500">{r.proj.formulaLabel}</td>
                  <td className="px-3 py-3 text-right">
                    {editingId === r.sp.id ? (
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          value={overrideVal}
                          onChange={(e) => setOverrideVal(e.target.value)}
                          className="input-field py-0.5 px-1.5 w-16 text-right text-xs"
                        />
                        <button onClick={() => saveOverride(r.sp.id)} className="text-[10px] font-semibold text-plum-600">
                          Save
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setEditingId(r.sp.id);
                          setOverrideVal(String(r.sp.manualOverrideQty ?? r.proj.formulaProjected));
                        }}
                        className="font-bold text-ink-800 dark:text-ivory-50 hover:text-plum-600 underline decoration-dotted tabular-nums"
                        title="Click to override"
                      >
                        {r.proj.finalProjected}
                        {r.sp.manualOverrideQty !== undefined && (
                          <span className="ml-1 text-[9px] font-normal text-plum-600">(edited)</span>
                        )}
                      </button>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-emerald-700">{r.curAvail}</td>
                  <td className={`px-3 py-3 text-right font-bold tabular-nums ${r.gap > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                    {r.gap > 0 ? `${r.gap} short` : 'Covered'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {r.gap > 0 && (
                      <button
                        onClick={() => generateDraftPO(r)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-plum-50 text-plum-700 hover:bg-plum-100 text-[11px] font-medium"
                      >
                        <Truck className="h-3 w-3" /> Raise PO
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
