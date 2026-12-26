import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './components/ui/Toast';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { CatalogueListPage } from './pages/catalogue/CatalogueListPage';
import { CatalogueFormPage } from './pages/catalogue/CatalogueFormPage';
import { CatalogueDetailPage } from './pages/catalogue/CatalogueDetailPage';
import { BooklistsPage } from './pages/booklists/BooklistsPage';
import { BooklistFormPage } from './pages/booklists/BooklistFormPage';
import { BooklistDetailPage } from './pages/booklists/BooklistDetailPage';
import { StockPage } from './pages/stock/StockPage';
import { PurchasingPage } from './pages/purchasing/PurchasingPage';
import { PurchaseOrderDetailPage } from './pages/purchasing/PurchaseOrderDetailPage';
import { OrdersPage } from './pages/orders/OrdersPage';
import { POSPage } from './pages/orders/POSPage';
import { OrderFormPage } from './pages/orders/OrderFormPage';
import { OrderDetailPage } from './pages/orders/OrderDetailPage';
import { ReturnsPage } from './pages/returns/ReturnsPage';
import { SeasonalPlanningPage } from './pages/returns/SeasonalPlanningPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<DashboardPage />} />

            {/* 01. Book & Stationery Catalogue */}
            <Route path="/catalogue" element={<CatalogueListPage />} />
            <Route path="/catalogue/new" element={<CatalogueFormPage />} />
            <Route path="/catalogue/:id" element={<CatalogueDetailPage />} />
            <Route path="/catalogue/:id/edit" element={<CatalogueFormPage />} />

            {/* 02. School Booklists & Bundles */}
            <Route path="/booklists" element={<BooklistsPage />} />
            <Route path="/booklists/new" element={<BooklistFormPage />} />
            <Route path="/booklists/:id" element={<BooklistDetailPage />} />
            <Route path="/booklists/:id/edit" element={<BooklistFormPage />} />

            {/* 03. Stock & Reservations */}
            <Route path="/stock" element={<StockPage />} />
            <Route path="/stock/reservations" element={<StockPage />} />
            <Route path="/stock/ledger" element={<StockPage />} />

            {/* 04. Publisher & Purchasing */}
            <Route path="/purchasing" element={<PurchasingPage />} />
            <Route path="/purchasing/:id" element={<PurchaseOrderDetailPage />} />

            {/* 05. Counter & School Orders */}
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/orders/pos" element={<POSPage />} />
            <Route path="/orders/new" element={<OrderFormPage />} />
            <Route path="/orders/:id" element={<OrderDetailPage />} />

            {/* 06. Returns & Seasonal Planning */}
            <Route path="/returns" element={<ReturnsPage />} />
            <Route path="/planning" element={<SeasonalPlanningPage />} />

            {/* Reports & Settings */}
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </ToastProvider>
  );
};

export default App;
