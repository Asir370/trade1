import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { ToastProvider } from './context/ToastContext';
import { ROLE_ROUTES, type UserRole } from './types';

import { LoginPage } from './pages/LoginPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { UserManagementPage } from './pages/admin/UserManagementPage';
import {
  AdminDealersPage,
  AdminRetailersPage,
  AdminProductsPage,
  AdminSuppliersPage,
  AdminPriceListsPage,
  AdminOrdersPage,
  AdminInventoryPage,
  AdminReportsPage,
  AdminSettingsPage,
} from './pages/admin/AdminModules';
import { SalesDashboard } from './pages/sales/SalesDashboard';
import { InventoryDashboard } from './pages/inventory/InventoryDashboard';
import { FinanceDashboard } from './pages/finance/FinanceDashboard';
import { DealerDashboard } from './pages/dealer/DealerDashboard';
import { CoreOperationsPage } from './pages/admin/CoreOperationsPage';

const ProtectedRoute: React.FC<{ allowedRole: UserRole; children: React.ReactNode }> = ({
  allowedRole,
  children,
}) => {
  const { currentUser } = useAuth();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (currentUser.role !== allowedRole) {
    return <Navigate to={ROLE_ROUTES[currentUser.role]} replace />;
  }
  return <>{children}</>;
};

const RootRedirect: React.FC = () => {
  const { currentUser } = useAuth();
  if (!currentUser) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_ROUTES[currentUser.role]} replace />;
};

const LoginGuard: React.FC = () => {
  const { currentUser } = useAuth();
  if (currentUser) return <Navigate to={ROLE_ROUTES[currentUser.role]} replace />;
  return <LoginPage />;
};

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <DataProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<LoginGuard />} />

              {/* Admin Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <UserManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/dealers"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <AdminDealersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/retailers"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <AdminRetailersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/products"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <AdminProductsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/suppliers"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <AdminSuppliersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/price-lists"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <AdminPriceListsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/orders"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <AdminOrdersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/inventory"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <AdminInventoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <AdminReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <AdminSettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/operations"
                element={
                  <ProtectedRoute allowedRole="ADMIN">
                    <CoreOperationsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/admin/operations/bulk-orders" element={<ProtectedRoute allowedRole="ADMIN"><CoreOperationsPage defaultType="BULK_ORDER" /></ProtectedRoute>} />
              <Route path="/admin/operations/retailer-orders" element={<ProtectedRoute allowedRole="ADMIN"><CoreOperationsPage defaultType="RETAILER_SELF_ORDER" /></ProtectedRoute>} />
              <Route path="/admin/operations/purchase-orders" element={<ProtectedRoute allowedRole="ADMIN"><CoreOperationsPage defaultType="PURCHASE_ORDER" /></ProtectedRoute>} />
              <Route path="/admin/operations/quantity-offers" element={<ProtectedRoute allowedRole="ADMIN"><CoreOperationsPage defaultType="QUANTITY_OFFER" /></ProtectedRoute>} />
              <Route path="/admin/operations/routes" element={<ProtectedRoute allowedRole="ADMIN"><CoreOperationsPage defaultType="DELIVERY_ROUTE" /></ProtectedRoute>} />
              <Route path="/admin/operations/territories" element={<ProtectedRoute allowedRole="ADMIN"><CoreOperationsPage defaultType="SALES_TERRITORY" /></ProtectedRoute>} />
              <Route path="/admin/operations/picking" element={<ProtectedRoute allowedRole="ADMIN"><CoreOperationsPage defaultType="PICKING_LIST" /></ProtectedRoute>} />
              <Route path="/admin/operations/purchase-returns" element={<ProtectedRoute allowedRole="ADMIN"><CoreOperationsPage defaultType="PURCHASE_RETURN" /></ProtectedRoute>} />
              <Route path="/admin/operations/targets" element={<ProtectedRoute allowedRole="ADMIN"><CoreOperationsPage defaultType="SALES_TARGET" /></ProtectedRoute>} />
              <Route path="/admin/operations/commissions" element={<ProtectedRoute allowedRole="ADMIN"><CoreOperationsPage defaultType="SALES_COMMISSION" /></ProtectedRoute>} />

              {/* Sales Team Routes */}
              <Route
                path="/sales/dashboard"
                element={
                  <ProtectedRoute allowedRole="SALES">
                    <SalesDashboard section="overview" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sales/dealers"
                element={
                  <ProtectedRoute allowedRole="SALES">
                    <SalesDashboard section="dealers" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sales/retailers"
                element={
                  <ProtectedRoute allowedRole="SALES">
                    <SalesDashboard section="retailers" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sales/orders"
                element={
                  <ProtectedRoute allowedRole="SALES">
                    <SalesDashboard section="orders" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sales/follow-ups"
                element={
                  <ProtectedRoute allowedRole="SALES">
                    <SalesDashboard section="followups" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sales/targets"
                element={
                  <ProtectedRoute allowedRole="SALES">
                    <SalesDashboard section="targets" />
                  </ProtectedRoute>
                }
              />

              {/* Inventory & Dispatch Routes */}
              <Route
                path="/inventory/dashboard"
                element={
                  <ProtectedRoute allowedRole="INVENTORY">
                    <InventoryDashboard section="overview" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventory/stock"
                element={
                  <ProtectedRoute allowedRole="INVENTORY">
                    <InventoryDashboard section="stock" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventory/dispatch"
                element={
                  <ProtectedRoute allowedRole="INVENTORY">
                    <InventoryDashboard section="dispatch" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventory/movements"
                element={
                  <ProtectedRoute allowedRole="INVENTORY">
                    <InventoryDashboard section="movements" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventory/tracking"
                element={
                  <ProtectedRoute allowedRole="INVENTORY">
                    <InventoryDashboard section="tracking" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventory/warehouses"
                element={
                  <ProtectedRoute allowedRole="INVENTORY">
                    <InventoryDashboard section="warehouses" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventory/operations"
                element={
                  <ProtectedRoute allowedRole="INVENTORY">
                    <InventoryDashboard section="operations" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventory/returns"
                element={
                  <ProtectedRoute allowedRole="INVENTORY">
                    <InventoryDashboard section="returns" />
                  </ProtectedRoute>
                }
              />

              {/* Finance Routes */}
              <Route
                path="/finance/dashboard"
                element={
                  <ProtectedRoute allowedRole="FINANCE">
                    <FinanceDashboard section="overview" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/finance/invoices"
                element={
                  <ProtectedRoute allowedRole="FINANCE">
                    <FinanceDashboard section="invoices" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/finance/payments"
                element={
                  <ProtectedRoute allowedRole="FINANCE">
                    <FinanceDashboard section="payments" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/finance/overdue"
                element={
                  <ProtectedRoute allowedRole="FINANCE">
                    <FinanceDashboard section="overdue" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/finance/returns"
                element={
                  <ProtectedRoute allowedRole="FINANCE">
                    <FinanceDashboard section="returns" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/finance/reports"
                element={
                  <ProtectedRoute allowedRole="FINANCE">
                    <FinanceDashboard section="reports" />
                  </ProtectedRoute>
                }
              />

              {/* Dealer / Retailer Routes */}
              <Route
                path="/dealer/dashboard"
                element={
                  <ProtectedRoute allowedRole="DEALER">
                    <DealerDashboard section="overview" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dealer/catalog"
                element={
                  <ProtectedRoute allowedRole="DEALER">
                    <DealerDashboard section="catalog" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dealer/orders"
                element={
                  <ProtectedRoute allowedRole="DEALER">
                    <DealerDashboard section="orders" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dealer/tracking"
                element={
                  <ProtectedRoute allowedRole="DEALER">
                    <DealerDashboard section="tracking" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dealer/invoices"
                element={
                  <ProtectedRoute allowedRole="DEALER">
                    <DealerDashboard section="invoices" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dealer/payments"
                element={
                  <ProtectedRoute allowedRole="DEALER">
                    <DealerDashboard section="payments" />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<RootRedirect />} />
            </Routes>
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
