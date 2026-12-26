import React, { useState, useMemo, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  BookMarked,
  Layers,
  Warehouse,
  Truck,
  ShoppingBag,
  RotateCcw,
  TrendingUp,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ShieldCheck,
  Store,
  AlertTriangle,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { useBookVerseStore } from '../../store/useBookVerseStore';
import { ROLES, getRoleLabel, computeAvailableStock } from '../../utils/rules';
import { cn, formatCurrency } from '../../utils/format';
import { RoleId } from '../../types/domain';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const {
    activeRole,
    setActiveRole,
    settings,
    setTheme,
    catalogue,
    booklists,
    orders,
    purchaseOrders,
    reservations,
    returns,
    stock,
  } = useBookVerseStore();

  // Apply theme class to html
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [settings.theme]);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setAlertsOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  // Ctrl+K global search shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 40);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Derive live exception alerts
  const alerts = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const list: Array<{ id: string; title: string; sub: string; to: string; tone: 'danger' | 'warning' }> = [];

    const lowStockItems = catalogue.filter((c) => {
      if (c.status !== 'active') return false;
      const totalAvail = stock
        .filter((s) => s.itemId === c.id)
        .reduce((sum, s) => sum + computeAvailableStock(s), 0);
      return totalAvail <= c.reorderPoint;
    });
    if (lowStockItems.length > 0) {
      list.push({
        id: 'low-stock',
        title: `${lowStockItems.length} edition(s) at or below reorder point`,
        sub: lowStockItems.slice(0, 2).map((i) => i.title).join(', '),
        to: '/stock',
        tone: 'warning',
      });
    }

    const backorders = purchaseOrders.filter((p) => p.status === 'backordered');
    if (backorders.length > 0) {
      list.push({
        id: 'backorders',
        title: `${backorders.length} supplier backorder(s) overdue`,
        sub: backorders.map((b) => b.refCode).join(', '),
        to: '/purchasing',
        tone: 'danger',
      });
    }

    const overdueRes = reservations.filter((r) => r.status === 'active' && r.expiryDate < today);
    if (overdueRes.length > 0) {
      list.push({
        id: 'overdue-res',
        title: `${overdueRes.length} overdue reservation(s)`,
        sub: overdueRes.map((r) => r.refCode).join(', '),
        to: '/stock/reservations',
        tone: 'danger',
      });
    }

    const pendingReturns = returns.filter((r) => r.status === 'pending');
    if (pendingReturns.length > 0) {
      list.push({
        id: 'pending-ret',
        title: `${pendingReturns.length} return request(s) awaiting review`,
        sub: pendingReturns.map((r) => r.refCode).join(', '),
        to: '/returns',
        tone: 'warning',
      });
    }

    const reviewBooklists = booklists.filter((b) => b.status === 'review');
    if (reviewBooklists.length > 0) {
      list.push({
        id: 'review-bl',
        title: `${reviewBooklists.length} school booklist(s) pending approval`,
        sub: reviewBooklists.map((b) => b.refCode).join(', '),
        to: '/booklists',
        tone: 'warning',
      });
    }

    return list;
  }, [catalogue, stock, purchaseOrders, reservations, returns, booklists]);

  // Global search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const out: Array<{ id: string; group: string; title: string; sub: string; to: string }> = [];

    catalogue
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.isbnOrSku.toLowerCase().includes(q) ||
          c.author.toLowerCase().includes(q) ||
          c.refCode.toLowerCase().includes(q) ||
          c.barcode.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .forEach((c) =>
        out.push({
          id: c.id,
          group: 'Catalogue',
          title: c.title,
          sub: `${c.isbnOrSku} · ${c.edition} · ${formatCurrency(c.price)}`,
          to: `/catalogue/${c.id}`,
        })
      );

    booklists
      .filter((b) => b.title.toLowerCase().includes(q) || b.refCode.toLowerCase().includes(q) || b.className.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((b) =>
        out.push({
          id: b.id,
          group: 'Booklists',
          title: b.title,
          sub: `${b.refCode} · v${b.version} · ${b.status}`,
          to: `/booklists/${b.id}`,
        })
      );

    orders
      .filter((o) => o.refCode.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((o) =>
        out.push({
          id: o.id,
          group: 'Orders',
          title: `${o.refCode} — ${o.customerName}`,
          sub: `${formatCurrency(o.grandTotal)} · ${o.status.replace('_', ' ')}`,
          to: `/orders/${o.id}`,
        })
      );

    purchaseOrders
      .filter((p) => p.refCode.toLowerCase().includes(q) || (p.requestRef || '').toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((p) =>
        out.push({
          id: p.id,
          group: 'Purchasing',
          title: p.refCode,
          sub: `${formatCurrency(p.totalAmount)} · ${p.status.replace('_', ' ')}`,
          to: `/purchasing/${p.id}`,
        })
      );

    return out;
  }, [searchQuery, catalogue, booklists, orders, purchaseOrders]);

  const navGroups: Array<{ label: string; items: NavItem[] }> = [
    {
      label: 'Operations',
      items: [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/orders/pos', label: 'Counter POS', icon: Store },
      ],
    },
    {
      label: 'Catalogue & Bundles',
      items: [
        { to: '/catalogue', label: 'Book Catalogue', icon: BookMarked },
        { to: '/booklists', label: 'School Booklists', icon: Layers, badge: booklists.filter((b) => b.status === 'review').length || undefined },
      ],
    },
    {
      label: 'Inventory & Supply',
      items: [
        { to: '/stock', label: 'Stock & Reservations', icon: Warehouse },
        { to: '/purchasing', label: 'Publisher Orders', icon: Truck, badge: purchaseOrders.filter((p) => p.status === 'backordered').length || undefined },
      ],
    },
    {
      label: 'Sales & Planning',
      items: [
        { to: '/orders', label: 'Counter & School Orders', icon: ShoppingBag, badge: orders.filter((o) => o.status === 'ready_pickup').length || undefined },
        { to: '/returns', label: 'Returns Queue', icon: RotateCcw, badge: returns.filter((r) => r.status === 'pending').length || undefined },
        { to: '/planning', label: 'Seasonal Planning', icon: TrendingUp },
      ],
    },
    {
      label: 'Insights & System',
      items: [
        { to: '/reports', label: 'Reports & Finance', icon: BarChart3 },
        { to: '/settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-white dark:bg-[#141923] border-r border-ivory-300 dark:border-[#242D3D]">
      <div className={cn('h-16 flex items-center justify-between px-4 border-b border-ivory-200 dark:border-[#232B3A]', collapsed && !isMobile && 'justify-center px-2')}>
        <BrandLogo compact={collapsed && !isMobile} />
        {isMobile ? (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-ink-500 hover:bg-ivory-200 dark:hover:bg-[#222B3B]"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !collapsed && (
            <button
              onClick={() => setCollapsed(true)}
              className="p-1 rounded-md text-ink-400 hover:bg-ivory-200 dark:hover:bg-[#222B3B] hover:text-ink-700"
              title="Collapse sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {collapsed && !isMobile && (
        <div className="flex justify-center py-2 border-b border-ivory-200 dark:border-[#232B3A]">
          <button
            onClick={() => setCollapsed(false)}
            className="p-1 rounded-md text-ink-400 hover:bg-ivory-200 dark:hover:bg-[#222B3B]"
            title="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {navGroups.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobile) && (
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-400 dark:text-ink-300/70">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/' || item.to === '/orders'}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors',
                        collapsed && !isMobile && 'justify-center px-2',
                        isActive
                          ? 'bg-plum-50 text-plum-700 dark:bg-plum-900/35 dark:text-plum-200 border border-plum-200/70 dark:border-plum-700/50'
                          : 'text-ink-600 dark:text-ivory-200 hover:bg-ivory-200/70 dark:hover:bg-[#1F2736] border border-transparent'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {(!collapsed || isMobile) && (
                      <>
                        <span className="truncate flex-1">{item.label}</span>
                        {item.badge !== undefined && (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-plum-600 text-white">
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Subtle footer */}
      <div className={cn('px-3 py-3 border-t border-ivory-200 dark:border-[#232B3A] text-[10px] text-ink-400 dark:text-ink-300/70', collapsed && !isMobile && 'text-center px-1')}>
        {collapsed && !isMobile ? (
          <span title="Powered by Legendary One">L1</span>
        ) : (
          <div className="space-y-0.5">
            <div className="font-medium text-ink-500 dark:text-ivory-300">Powered by Legendary One</div>
            <div>Local Demo · Browser Storage</div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-ivory-100 dark:bg-[#10141C]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 no-print',
          collapsed ? 'w-[68px]' : 'w-[244px]'
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden flex no-print">
          <div className="fixed inset-0 bg-ink-900/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">{renderSidebarContent(true)}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#141923]/95 backdrop-blur border-b border-ivory-300 dark:border-[#242D3D] px-4 lg:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-ink-600 hover:bg-ivory-200 dark:text-ivory-200 dark:hover:bg-[#222B3B]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Search Trigger */}
            <div className="relative max-w-md w-full">
              <button
                onClick={() => {
                  setSearchOpen(true);
                  setTimeout(() => searchInputRef.current?.focus(), 40);
                }}
                className="w-full flex items-center gap-2 rounded-lg border border-ivory-300 dark:border-[#2C364A] bg-ivory-50 dark:bg-[#10151F] px-3 py-1.5 text-sm text-ink-400 hover:border-plum-400 transition-colors"
              >
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate flex-1 text-left">Search ISBN, title, order, PO…</span>
                <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-[#1B2230] border border-ivory-300 dark:border-[#2E394E] rounded text-ink-500">
                  Ctrl K
                </kbd>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Theme toggle */}
            <button
              onClick={() => setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
              className="p-2 rounded-lg text-ink-600 dark:text-ivory-200 hover:bg-ivory-200 dark:hover:bg-[#222B3B]"
              title={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} mode`}
              aria-label="Toggle theme"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications / Exceptions Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  setAlertsOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-lg text-ink-600 dark:text-ivory-200 hover:bg-ivory-200 dark:hover:bg-[#222B3B]"
                aria-label="Operational exceptions"
              >
                <Bell className="h-4 w-4" />
                {alerts.length > 0 && (
                  <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#141923]" />
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#181F2C] border border-ivory-300 dark:border-[#2A3447] rounded-xl shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-2.5 border-b border-ivory-200 dark:border-[#252E3F] flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-ink-600 dark:text-ivory-200">
                      Exceptions Queue ({alerts.length})
                    </span>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-ivory-200 dark:divide-[#232C3C]">
                    {alerts.length === 0 ? (
                      <div className="p-4 text-xs text-ink-500 text-center">All clear — no open exceptions.</div>
                    ) : (
                      alerts.map((a) => (
                        <button
                          key={a.id}
                          onClick={() => {
                            navigate(a.to);
                            setAlertsOpen(false);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-ivory-100 dark:hover:bg-[#202838] flex items-start gap-2.5"
                        >
                          <AlertTriangle
                            className={cn(
                              'h-4 w-4 shrink-0 mt-0.5',
                              a.tone === 'danger' ? 'text-rose-500' : 'text-amber-500'
                            )}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-ink-800 dark:text-ivory-100">{a.title}</div>
                            <div className="text-[11px] text-ink-500 dark:text-ivory-300 truncate">{a.sub}</div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Role Switcher / Profile Menu */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setAlertsOpen(false);
                }}
                className="flex items-center gap-2 pl-2 pr-3 py-1 rounded-full border border-ivory-300 dark:border-[#2C364A] bg-ivory-50 dark:bg-[#1A2130] hover:border-plum-400 transition-colors"
              >
                <span className="h-6 w-6 rounded-full bg-plum-600 text-white flex items-center justify-center text-[11px] font-bold">
                  {getRoleLabel(activeRole).charAt(0)}
                </span>
                <span className="hidden sm:inline text-xs font-medium text-ink-700 dark:text-ivory-100">
                  {getRoleLabel(activeRole)}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#181F2C] border border-ivory-300 dark:border-[#2A3447] rounded-xl shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-ivory-200 dark:border-[#252E3F] bg-ivory-50 dark:bg-[#131822]">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-800 dark:text-ivory-100">
                      <ShieldCheck className="h-3.5 w-3.5 text-plum-600" />
                      Demo Role Switcher
                    </div>
                    <p className="text-[10px] text-ink-500 dark:text-ivory-300 mt-0.5">
                      Simulated frontend permissions only — not production authentication.
                    </p>
                  </div>
                  <div className="p-1.5">
                    {ROLES.map((role) => (
                      <button
                        key={role.id}
                        onClick={() => {
                          setActiveRole(role.id as RoleId);
                          setProfileOpen(false);
                        }}
                        className={cn(
                          'w-full text-left px-3 py-2 rounded-lg text-xs transition-colors',
                          activeRole === role.id
                            ? 'bg-plum-50 text-plum-800 dark:bg-plum-900/40 dark:text-plum-200 font-semibold'
                            : 'text-ink-700 dark:text-ivory-200 hover:bg-ivory-100 dark:hover:bg-[#222B3B]'
                        )}
                      >
                        <div>{role.label}</div>
                        <div className="text-[10px] font-normal text-ink-500 dark:text-ivory-300/80 line-clamp-1">
                          {role.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Global Search Overlay */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-[75] bg-ink-900/50 backdrop-blur-[2px] flex items-start justify-center pt-20 p-4 no-print"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-[#171C26] border border-ivory-300 dark:border-[#2A3447] rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-ivory-200 dark:border-[#252E3E]">
              <Search className="h-4 w-4 text-plum-600 shrink-0" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Type ISBN, SKU, book title, author, booklist, order or PO ref…"
                className="flex-1 bg-transparent text-sm text-ink-800 dark:text-ivory-100 placeholder:text-ink-400 focus:outline-none"
              />
              <button
                onClick={() => setSearchOpen(false)}
                className="text-xs text-ink-400 hover:text-ink-700 px-1.5 py-0.5 border border-ivory-300 rounded"
              >
                ESC
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-ivory-200 dark:divide-[#232C3C]">
              {!searchQuery.trim() ? (
                <div className="p-6 text-center text-xs text-ink-500">
                  Start typing to jump directly to any edition, booklist, order, or purchase order.
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-ink-500">
                  No matching records found for “{searchQuery}”.
                </div>
              ) : (
                searchResults.map((r) => (
                  <button
                    key={`${r.group}-${r.id}`}
                    onClick={() => {
                      navigate(r.to);
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-ivory-100 dark:hover:bg-[#202838] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink-800 dark:text-ivory-100 truncate">{r.title}</div>
                      <div className="text-xs text-ink-500 dark:text-ivory-300 truncate">{r.sub}</div>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-ivory-200 dark:bg-[#252E3F] text-ink-600 dark:text-ivory-200 shrink-0">
                      {r.group}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
