import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  Layers,
  BookmarkCheck,
  Truck,
  BookOpen,
  AlertCircle,
  Plus,
  Store,
  ArrowRight,
  Clock,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useBookVerseStore } from '../store/useBookVerseStore';
import { computeAvailableStock, computeBundleAvailability } from '../utils/rules';
import { formatCurrency, formatDate } from '../utils/format';
import { StatusBadge, statusToneFor } from '../components/ui/StatusBadge';

const PIE_COLORS = ['#1C3144', '#6B2D5C', '#B45309', '#9F1239'];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [branchFilter, setBranchFilter] = useState<string>('all');

  const {
    branches,
    catalogue,
    booklists,
    stock,
    orders,
    purchaseOrders,
    reservations,
    returns,
    activities,
    schools,
  } = useBookVerseStore();

  const metrics = useMemo(() => {
    const filteredOrders = orders.filter(
      (o) =>
        (branchFilter === 'all' || o.branchId === branchFilter) &&
        !['cancelled', 'reversed'].includes(o.status)
    );
    const totalSales = filteredOrders.reduce((sum, o) => sum + o.grandTotal, 0);
    const bundleOrdersCount = filteredOrders.filter((o) => o.type === 'school_order').length;
    const bundleUnits = filteredOrders
      .filter((o) => o.type === 'school_order')
      .reduce((sum, o) => sum + (o.bundleQty || 0), 0);

    const filteredStock = stock.filter(
      (s) => branchFilter === 'all' || s.branchId === branchFilter
    );
    const reservedUnits = filteredStock.reduce((sum, s) => sum + s.reserved, 0);
    const availableUnits = filteredStock.reduce((sum, s) => sum + computeAvailableStock(s), 0);
    const onHandUnits = filteredStock.reduce((sum, s) => sum + s.onHand, 0);
    const damagedUnits = filteredStock.reduce((sum, s) => sum + s.damaged, 0);

    const backorderPOs = purchaseOrders.filter(
      (p) =>
        (branchFilter === 'all' || p.branchId === branchFilter) &&
        p.status === 'backordered'
    );
    const backorderUnits = backorderPOs.reduce(
      (sum, p) =>
        sum + p.lines.reduce((ls, l) => ls + Math.max(0, l.orderedQty - l.receivedQty), 0),
      0
    );

    const editionsInStock = catalogue.filter((c) => {
      if (c.status !== 'active') return false;
      const avail = filteredStock
        .filter((s) => s.itemId === c.id)
        .reduce((sum, s) => sum + computeAvailableStock(s), 0);
      return avail > 0;
    }).length;

    const schoolDues = filteredOrders
      .filter((o) => o.type === 'school_order')
      .reduce((sum, o) => sum + o.dueAmount, 0);

    return {
      totalSales,
      orderCount: filteredOrders.length,
      bundleOrdersCount,
      bundleUnits,
      reservedUnits,
      availableUnits,
      onHandUnits,
      damagedUnits,
      backorderPOsCount: backorderPOs.length,
      backorderUnits,
      editionsInStock,
      activeCatalogueCount: catalogue.filter((c) => c.status === 'active').length,
      schoolDues,
    };
  }, [orders, stock, purchaseOrders, catalogue, branchFilter]);

  // Pickup & school queue prioritized on the dashboard
  const activeQueue = useMemo(() => {
    return orders
      .filter(
        (o) =>
          (branchFilter === 'all' || o.branchId === branchFilter) &&
          ['confirmed', 'picking', 'ready_pickup'].includes(o.status)
      )
      .sort((a, b) => (a.status === 'ready_pickup' ? -1 : 1));
  }, [orders, branchFilter]);

  // Chart data: Sales by School vs Counter
  const salesByTypeData = useMemo(() => {
    const filtered = orders.filter(
      (o) =>
        (branchFilter === 'all' || o.branchId === branchFilter) &&
        !['cancelled', 'reversed'].includes(o.status)
    );
    const byBranch = branches.map((br) => {
      const brOrders = filtered.filter((o) => o.branchId === br.id);
      return {
        name: br.code,
        branch: br.name,
        School: Math.round(
          brOrders.filter((o) => o.type === 'school_order').reduce((s, o) => s + o.grandTotal, 0)
        ),
        Counter: Math.round(
          brOrders.filter((o) => o.type === 'counter_pos').reduce((s, o) => s + o.grandTotal, 0)
        ),
      };
    });
    return byBranch;
  }, [orders, branches, branchFilter]);

  const stockCompositionData = useMemo(
    () => [
      { name: 'Available', value: metrics.availableUnits },
      { name: 'Reserved', value: metrics.reservedUnits },
      { name: 'Damaged', value: metrics.damagedUnits },
    ].filter((x) => x.value > 0),
    [metrics]
  );

  // Exceptions panel
  const exceptions = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const lowStock = catalogue.filter((c) => {
      if (c.status !== 'active') return false;
      const avail = stock
        .filter((s) => s.itemId === c.id && (branchFilter === 'all' || s.branchId === branchFilter))
        .reduce((sum, s) => sum + computeAvailableStock(s), 0);
      return avail <= c.reorderPoint;
    });
    const overdueRes = reservations.filter((r) => r.status === 'active' && r.expiryDate < today);
    const pendingReturns = returns.filter((r) => r.status === 'pending');
    const reviewLists = booklists.filter((b) => b.status === 'review');

    return { lowStock, overdueRes, pendingReturns, reviewLists };
  }, [catalogue, stock, reservations, returns, booklists, branchFilter]);

  const kpis = [
    {
      label: 'Total Sales',
      value: formatCurrency(metrics.totalSales),
      sub: `${metrics.orderCount} active/completed orders`,
      icon: IndianRupee,
      to: '/reports',
      accent: 'text-ink-700 bg-ink-50 dark:bg-ink-800/70 dark:text-ink-200',
    },
    {
      label: 'Textbook Bundle Orders',
      value: String(metrics.bundleOrdersCount),
      sub: `${metrics.bundleUnits} school bundles ordered`,
      icon: Layers,
      to: '/orders?type=school_order',
      accent: 'text-plum-700 bg-plum-50 dark:bg-plum-900/40 dark:text-plum-200',
    },
    {
      label: 'Reserved Stock',
      value: `${metrics.reservedUnits} units`,
      sub: `${metrics.availableUnits} available to sell`,
      icon: BookmarkCheck,
      to: '/stock/reservations',
      accent: 'text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300',
    },
    {
      label: 'Supplier Backorders',
      value: `${metrics.backorderPOsCount} POs`,
      sub: `${metrics.backorderUnits} pending units delayed`,
      icon: Truck,
      to: '/purchasing',
      accent: 'text-rose-700 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-300',
    },
    {
      label: 'Editions in Stock',
      value: `${metrics.editionsInStock} / ${metrics.activeCatalogueCount}`,
      sub: `${metrics.onHandUnits} total physical units`,
      icon: BookOpen,
      to: '/catalogue',
      accent: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300',
    },
    {
      label: 'Outstanding School Dues',
      value: formatCurrency(metrics.schoolDues),
      sub: 'Demo local receivable balance',
      icon: AlertCircle,
      to: '/orders',
      accent: 'text-plum-700 bg-plum-50 dark:bg-plum-900/40 dark:text-plum-200',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50 tracking-tight">
            Bookstore &amp; School Season Desk
          </h1>
          <p className="text-sm text-ink-500 dark:text-ivory-300 mt-0.5">
            Live operational snapshot computed directly from persisted local records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="input-field w-auto py-1.5 text-xs font-medium"
            aria-label="Filter by branch"
          >
            <option value="all">All Branches ({branches.length})</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <Link to="/orders/pos" className="btn-primary py-1.5 text-xs">
            <Store className="h-3.5 w-3.5" /> Open POS
          </Link>
          <Link to="/booklists/new" className="btn-secondary py-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" /> New Booklist
          </Link>
          <Link to="/catalogue/new" className="btn-secondary py-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" /> Add Edition
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              onClick={() => navigate(kpi.to)}
              className="card-surface p-4 text-left hover:border-plum-300 dark:hover:border-plum-700 transition-colors group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-ink-500 dark:text-ivory-300">
                    {kpi.label}
                  </div>
                  <div className="text-xl font-bold text-ink-800 dark:text-ivory-50 mt-1 font-sans tabular-nums">
                    {kpi.value}
                  </div>
                  <div className="text-[11px] text-ink-400 dark:text-ivory-300/80 mt-0.5 truncate">
                    {kpi.sub}
                  </div>
                </div>
                <div className={`p-2.5 rounded-xl shrink-0 ${kpi.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 pt-2 border-t border-ivory-200 dark:border-[#242D3E] flex items-center justify-between text-[11px] font-medium text-plum-600 dark:text-plum-300">
                <span>View records</span>
                <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Primary Working Queue + Exceptions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Pickup & Allocation Queue */}
        <div className="lg:col-span-2 card-surface overflow-hidden">
          <div className="px-5 py-4 border-b border-ivory-200 dark:border-[#242D3E] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink-800 dark:text-ivory-50 font-serif">
                School Pickup &amp; Picking Queue
              </h2>
              <p className="text-xs text-ink-500 dark:text-ivory-300">
                Active grouped school orders holding reserved stock
              </p>
            </div>
            <Link to="/orders" className="text-xs font-medium text-plum-600 dark:text-plum-300 hover:underline">
              All Orders →
            </Link>
          </div>
          <div className="overflow-x-auto">
            {activeQueue.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-500">
                No school orders currently in picking or ready-for-pickup queue.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-ivory-50 dark:bg-[#131822] text-[11px] uppercase tracking-wider text-ink-500 dark:text-ivory-300 border-b border-ivory-200 dark:border-[#242D3E]">
                  <tr>
                    <th className="text-left px-5 py-2.5 font-semibold">Order</th>
                    <th className="text-left px-4 py-2.5 font-semibold">School / Customer</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Bundles</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Due</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
                  {activeQueue.map((ord) => (
                    <tr
                      key={ord.id}
                      onClick={() => navigate(`/orders/${ord.id}`)}
                      className="hover:bg-ivory-100/70 dark:hover:bg-[#1E2534] cursor-pointer"
                    >
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-ink-700 dark:text-ivory-100">
                        {ord.refCode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-ink-800 dark:text-ivory-100">{ord.customerName}</div>
                        <div className="text-[11px] text-ink-400">{ord.fulfilmentMode} · {formatDate(ord.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-medium tabular-nums">
                        {ord.bundleQty || '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold text-plum-700 dark:text-plum-300 tabular-nums">
                        {formatCurrency(ord.dueAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge label={ord.status} tone={statusToneFor(ord.status)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Notable Exceptions */}
        <div className="card-surface p-5 flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink-800 dark:text-ivory-50 font-serif">
              Attention &amp; Exceptions
            </h2>
            <p className="text-xs text-ink-500 dark:text-ivory-300">
              Items requiring stock, approval, or supplier action
            </p>
          </div>
          <div className="space-y-2.5 flex-1">
            <Link
              to="/stock"
              className="block p-3 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/30 hover:bg-amber-50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                  Low Stock Alerts
                </span>
                <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                  {exceptions.lowStock.length}
                </span>
              </div>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5 truncate">
                {exceptions.lowStock.length
                  ? exceptions.lowStock.slice(0, 2).map((i) => i.title).join(', ')
                  : 'All editions above reorder point'}
              </p>
            </Link>

            <Link
              to="/stock/reservations"
              className="block p-3 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50/60 dark:bg-rose-950/30 hover:bg-rose-50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                  Overdue Reservations
                </span>
                <span className="text-xs font-bold text-rose-700 dark:text-rose-300">
                  {exceptions.overdueRes.length}
                </span>
              </div>
              <p className="text-[11px] text-rose-800/80 dark:text-rose-300/80 mt-0.5">
                {exceptions.overdueRes.length
                  ? `${exceptions.overdueRes.map((r) => r.refCode).join(', ')} past expiry`
                  : 'No expired reservations'}
              </p>
            </Link>

            <Link
              to="/booklists"
              className="block p-3 rounded-lg border border-ink-200 dark:border-ink-700 bg-ink-50/60 dark:bg-ink-900/40 hover:bg-ink-50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-800 dark:text-ink-200">
                  Booklists Pending Approval
                </span>
                <span className="text-xs font-bold text-ink-700 dark:text-ink-200">
                  {exceptions.reviewLists.length}
                </span>
              </div>
              <p className="text-[11px] text-ink-600 dark:text-ink-300 mt-0.5 truncate">
                {exceptions.reviewLists.length
                  ? exceptions.reviewLists.map((b) => b.title).join(', ')
                  : 'All active booklists approved'}
              </p>
            </Link>

            <Link
              to="/returns"
              className="block p-3 rounded-lg border border-plum-200 dark:border-plum-800/60 bg-plum-50/60 dark:bg-plum-950/30 hover:bg-plum-50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-plum-900 dark:text-plum-200 flex items-center gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5" /> Returns Awaiting Review
                </span>
                <span className="text-xs font-bold text-plum-700 dark:text-plum-300">
                  {exceptions.pendingReturns.length}
                </span>
              </div>
              <p className="text-[11px] text-plum-800/80 dark:text-plum-300/80 mt-0.5">
                Check eligibility &amp; condition before restock
              </p>
            </Link>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-ink-800 dark:text-ivory-50 font-serif">
                Branch Sales: School Bundles vs Counter POS (INR)
              </h2>
              <p className="text-xs text-ink-500 dark:text-ivory-300">
                Computed from non-cancelled orders across branches
              </p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesByTypeData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D2" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4E7A9C' }} />
                <YAxis tick={{ fontSize: 11, fill: '#4E7A9C' }} />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v ?? 0))}
                  contentStyle={{ borderRadius: 10, border: '1px solid #E8E0D2', fontSize: 12 }}
                />
                <Bar dataKey="School" fill="#6B2D5C" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Counter" fill="#1C3144" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="text-sm font-semibold text-ink-800 dark:text-ivory-50 font-serif">
            Physical Stock Composition
          </h2>
          <p className="text-xs text-ink-500 dark:text-ivory-300 mb-3">
            Available vs Reserved vs Damaged units
          </p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stockCompositionData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={3}
                >
                  {stockCompositionData.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-4 text-xs mt-1">
            {stockCompositionData.map((item, idx) => (
              <div key={item.name} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                />
                <span className="text-ink-600 dark:text-ivory-200">
                  {item.name}: <strong>{item.value}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bundle Readiness + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink-800 dark:text-ivory-50 font-serif">
              School Bundle Availability Snapshot
            </h2>
            <Link to="/booklists" className="text-xs font-medium text-plum-600 dark:text-plum-300 hover:underline">
              Manage →
            </Link>
          </div>
          <div className="space-y-2.5">
            {booklists.slice(0, 4).map((bl) => {
              const avail = computeBundleAvailability(bl.components, catalogue, stock, branchFilter);
              const school = schools.find((s) => s.id === bl.schoolId);
              return (
                <Link
                  key={bl.id}
                  to={`/booklists/${bl.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-ivory-200 dark:border-[#242D3E] hover:border-plum-300 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink-800 dark:text-ivory-100 truncate">
                      {bl.title}
                    </div>
                    <div className="text-[11px] text-ink-500 dark:text-ivory-300 truncate">
                      {school?.alias} · v{bl.version} · {bl.components.length} items
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-ink-800 dark:text-ivory-50 tabular-nums">
                      {avail.maxCompleteBundles} complete
                    </div>
                    <div className="text-[10px] text-ink-400">
                      {avail.maxMandatoryBundles} mandatory-only
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink-800 dark:text-ivory-50 font-serif">
              Recent Activity Trail
            </h2>
            <Link to="/settings" className="text-xs font-medium text-plum-600 dark:text-plum-300 hover:underline">
              Full Log →
            </Link>
          </div>
          <div className="space-y-3">
            {activities.slice(0, 6).map((act) => (
              <div key={act.id} className="flex items-start gap-2.5 text-xs">
                <Clock className="h-3.5 w-3.5 text-ink-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-ink-800 dark:text-ivory-100">
                    {act.action}{' '}
                    {act.entityRef && (
                      <span className="font-mono text-[11px] text-plum-600 dark:text-plum-300">
                        ({act.entityRef})
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-ink-500 dark:text-ivory-300 truncate">
                    {act.summary}
                  </div>
                </div>
                <span className="text-[10px] text-ink-400 shrink-0">
                  {formatDate(act.timestamp, 'dd MMM')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
