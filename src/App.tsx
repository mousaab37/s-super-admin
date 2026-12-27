import React, { lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { RequireAuth, PublicOnly } from "./routes/RequireAuth";
import { RoleGuard } from "./routes/RoleGuard";
import { Login } from "./pages/Login";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { NotFound } from "./pages/NotFound";
import { Toaster } from "./components/ui/sonner";
import { useAuthStore } from "./store/authStore";

const Dashboard = lazy(() => import("./pages/Dashboard").then((m) => ({ default: m.Dashboard })));
const OrdersPage = lazy(() => import("./pages/OrdersPage").then((m) => ({ default: m.OrdersPage })));
const RestaurantsPage = lazy(() => import("./pages/RestaurantsPage").then((m) => ({ default: m.RestaurantsPage })));
const CategoriesPage = lazy(() => import("./pages/CategoriesPage").then((m) => ({ default: m.CategoriesPage })));
const UsersPage = lazy(() => import("./pages/UsersPage").then((m) => ({ default: m.UsersPage })));
const ClientsPage = lazy(() => import("./pages/ClientsPage").then((m) => ({ default: m.ClientsPage })));
const DriversPage = lazy(() => import("./pages/DriversPage").then((m) => ({ default: m.DriversPage })));
const LiveMapPage = lazy(() => import("./pages/LiveMapPage").then((m) => ({ default: m.LiveMapPage })));
const WelcomeScreensPage = lazy(() => import("./pages/WelcomeScreensPage").then((m) => ({ default: m.WelcomeScreensPage })));
const OffersPage = lazy(() => import("./pages/OffersPage").then((m) => ({ default: m.OffersPage })));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage").then((m) => ({ default: m.NotificationsPage })));
const CommissionsPage = lazy(() => import("./pages/CommissionsPage").then((m) => ({ default: m.CommissionsPage })));
const CouponsPage = lazy(() => import("./pages/CouponsPage").then((m) => ({ default: m.CouponsPage })));
const ItemDiscountsPage = lazy(() => import("./pages/ItemDiscountsPage").then((m) => ({ default: m.ItemDiscountsPage })));
const DeliveryOffersPage = lazy(() => import("./pages/DeliveryOffersPage").then((m) => ({ default: m.DeliveryOffersPage })));
const PlatformOffersPage = lazy(() => import("./pages/PlatformOffersPage").then((m) => ({ default: m.PlatformOffersPage })));
const FinancePage = lazy(() => import("./pages/FinancePage").then((m) => ({ default: m.FinancePage })));
const RestaurantSettlementsPage = lazy(() => import("./pages/RestaurantSettlementsPage").then((m) => ({ default: m.RestaurantSettlementsPage })));
const SettlementRequestsPage = lazy(() => import("./pages/SettlementRequestsPage").then((m) => ({ default: m.SettlementRequestsPage })));
const DebtOverviewPage = lazy(() => import("./pages/DebtOverviewPage").then((m) => ({ default: m.DebtOverviewPage })));
const DriverSettlementsPage = lazy(() => import("./pages/DriverSettlementsPage").then((m) => ({ default: m.DriverSettlementsPage })));
const OrderTimelinePage = lazy(() => import("./pages/OrderTimelinePage").then((m) => ({ default: m.OrderTimelinePage })));
const DriverLogPage = lazy(() => import("./pages/DriverLogPage").then((m) => ({ default: m.DriverLogPage })));
const RestaurantLogPage = lazy(() => import("./pages/RestaurantLogPage").then((m) => ({ default: m.RestaurantLogPage })));
const AuditLogsPage = lazy(() => import("./pages/AuditLogsPage").then((m) => ({ default: m.AuditLogsPage })));
const RatingsPage = lazy(() => import("./pages/RatingsPage").then((m) => ({ default: m.RatingsPage })));
const ZonesPage = lazy(() => import("./pages/ZonesPage").then((m) => ({ default: m.ZonesPage })));
const AppContactPage = lazy(() => import("./pages/AppContactPage").then((m) => ({ default: m.AppContactPage })));
const AppDocumentPage = lazy(() => import("./pages/AppDocumentPage").then((m) => ({ default: m.AppDocumentPage })));
const VehicleTypesPage = lazy(() => import("./pages/VehicleTypesPage").then((m) => ({ default: m.VehicleTypesPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const SupportTicketsPage = lazy(() => import("./pages/SupportTicketsPage").then((m) => ({ default: m.SupportTicketsPage })));
const CustomersReportPage = lazy(() => import("./pages/reports/CustomersReportPage").then((m) => ({ default: m.CustomersReportPage })));
const DriversReportPage = lazy(() => import("./pages/reports/DriversReportPage").then((m) => ({ default: m.DriversReportPage })));
const RestaurantsReportPage = lazy(() => import("./pages/reports/RestaurantsReportPage").then((m) => ({ default: m.RestaurantsReportPage })));
const FinanceReportPage = lazy(() => import("./pages/reports/FinanceReportPage").then((m) => ({ default: m.FinanceReportPage })));
const PlaceholderPage = lazy(() => import("./pages/PlaceholderPage").then((m) => ({ default: m.PlaceholderPage })));

export default function App() {
  const { checkSession } = useAuthStore();

  useEffect(() => {
    // Check and restore real Supabase Auth session
    checkSession();
  }, [checkSession]);

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Login Route */}
        <Route
          path="/login"
          element={
            <PublicOnly>
              <Login />
            </PublicOnly>
          }
        />

        {/* Outside both guards: a recovery session is neither signed in nor public */}
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Protected Super Admin Dashboard Routes */}
        <Route
          path="/"
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<RoleGuard permission="dashboard.view"><Dashboard /></RoleGuard>} />
          <Route path="orders" element={<RoleGuard permission="orders.view"><OrdersPage /></RoleGuard>} />
          <Route path="orders/archive" element={<RoleGuard permission="orders.view"><OrdersPage /></RoleGuard>} />
          <Route path="live-orders" element={<RoleGuard permission="orders.view"><OrdersPage /></RoleGuard>} />
          <Route path="restaurants" element={<RoleGuard permission="restaurants.view"><RestaurantsPage /></RoleGuard>} />
          <Route path="categories" element={<RoleGuard permission="categories.view"><CategoriesPage /></RoleGuard>} />
          <Route path="commissions" element={<RoleGuard permission="commissions.view"><CommissionsPage /></RoleGuard>} />
          <Route path="restaurant-commissions" element={<RoleGuard permission="commissions.view"><CommissionsPage /></RoleGuard>} />
          <Route path="drivers" element={<RoleGuard permission="drivers.view"><DriversPage /></RoleGuard>} />
          <Route path="drivers/map" element={<RoleGuard permission="drivers.track"><LiveMapPage /></RoleGuard>} />
          <Route path="live-map" element={<RoleGuard permission="drivers.track"><LiveMapPage /></RoleGuard>} />
          <Route path="vehicle-types" element={<RoleGuard permission="settings.view"><VehicleTypesPage /></RoleGuard>} />
          <Route path="promotions" element={<RoleGuard permission="coupons.view"><CouponsPage /></RoleGuard>} />
          <Route path="coupons" element={<RoleGuard permission="coupons.view"><CouponsPage /></RoleGuard>} />
          <Route path="item-discounts" element={<RoleGuard permission="restaurant_offers.view"><ItemDiscountsPage /></RoleGuard>} />
          <Route path="restaurant-offers" element={<RoleGuard permission="restaurant_offers.view"><ItemDiscountsPage /></RoleGuard>} />
          <Route path="platform-offers" element={<RoleGuard permission="platform_offers.view"><PlatformOffersPage /></RoleGuard>} />
          <Route path="delivery-offers" element={<RoleGuard permission="platform_offers.view"><DeliveryOffersPage /></RoleGuard>} />
          <Route path="delivery-discounts" element={<RoleGuard permission="platform_offers.view"><DeliveryOffersPage /></RoleGuard>} />
          <Route path="offers" element={<RoleGuard permission="banners.view"><OffersPage /></RoleGuard>} />
          <Route path="welcome-screens" element={<RoleGuard permission="banners.view"><WelcomeScreensPage /></RoleGuard>} />
          <Route path="notifications" element={<RoleGuard permission="notifications.view"><NotificationsPage /></RoleGuard>} />
          <Route path="clients" element={<RoleGuard permission="customers.view"><ClientsPage /></RoleGuard>} />
          <Route path="customers" element={<RoleGuard permission="customers.view"><ClientsPage /></RoleGuard>} />
          <Route path="refusal-customers" element={<Navigate to="/clients?filter=blocked" replace />} />
          <Route path="ratings" element={<RoleGuard permission="ratings.view"><RatingsPage /></RoleGuard>} />
          <Route path="users" element={<RoleGuard permission="staff.manage"><UsersPage /></RoleGuard>} />
          <Route path="support-team" element={<RoleGuard permission="staff.manage"><UsersPage /></RoleGuard>} />
          <Route path="finance" element={<RoleGuard permission="finance.view"><FinancePage /></RoleGuard>} />
          <Route path="finances" element={<RoleGuard permission="finance.view"><FinancePage /></RoleGuard>} />
          <Route path="restaurant-settlements" element={<RoleGuard permission="finance.view"><RestaurantSettlementsPage /></RoleGuard>} />
          <Route path="finance/restaurants" element={<RoleGuard permission="finance.view"><RestaurantSettlementsPage /></RoleGuard>} />
          <Route path="driver-settlements" element={<RoleGuard permission="finance.view"><DriverSettlementsPage /></RoleGuard>} />
          <Route path="finance/drivers" element={<RoleGuard permission="finance.view"><DriverSettlementsPage /></RoleGuard>} />
          <Route path="settlement-requests" element={<RoleGuard permission="finance.view"><SettlementRequestsPage /></RoleGuard>} />
          <Route path="debt-overview" element={<RoleGuard permission="finance.view"><DebtOverviewPage /></RoleGuard>} />
          <Route path="audit-log" element={<RoleGuard permission="audit.view"><AuditLogsPage /></RoleGuard>} />
          <Route path="logs/order" element={<RoleGuard permission="audit.view"><OrderTimelinePage /></RoleGuard>} />
          <Route path="logs/drivers" element={<RoleGuard permission="audit.view"><DriverLogPage /></RoleGuard>} />
          <Route path="logs/restaurants" element={<RoleGuard permission="audit.view"><RestaurantLogPage /></RoleGuard>} />
          <Route path="activities/*" element={<Navigate to="/audit-log" replace />} />
          <Route path="restaurant-activities" element={<Navigate to="/audit-log" replace />} />
          <Route path="driver-activities" element={<Navigate to="/audit-log" replace />} />
          <Route path="client-activities" element={<Navigate to="/audit-log" replace />} />
          <Route path="audit" element={<RoleGuard permission="audit.view"><AuditLogsPage /></RoleGuard>} />
          <Route path="settings" element={<RoleGuard permission="settings.view"><SettingsPage /></RoleGuard>} />
          <Route path="zones" element={<RoleGuard permission="settings.view"><ZonesPage /></RoleGuard>} />
          <Route path="app-content/privacy" element={<RoleGuard permission="settings.view"><AppDocumentPage kind="privacy" /></RoleGuard>} />
          <Route path="app-content/terms" element={<RoleGuard permission="settings.view"><AppDocumentPage kind="terms" /></RoleGuard>} />
          <Route path="app-content/about" element={<RoleGuard permission="settings.view"><AppDocumentPage kind="about" /></RoleGuard>} />
          <Route path="app-content/contact" element={<RoleGuard permission="settings.view"><AppContactPage /></RoleGuard>} />
          <Route path="app-content/policies" element={<Navigate to="/app-content/privacy" replace />} />
          <Route path="client-app/faq" element={<Navigate to="/app-content/policies" replace />} />
          <Route path="faq" element={<Navigate to="/app-content/policies" replace />} />
          <Route path="client-app/policy" element={<Navigate to="/app-content/privacy" replace />} />
          <Route path="policy" element={<Navigate to="/app-content/privacy" replace />} />
          <Route path="system-guardrails" element={<Navigate to="/settings?tab=promo" replace />} />
          <Route path="promo-settings" element={<Navigate to="/settings?tab=promo" replace />} />
          <Route path="reports/customers" element={<RoleGuard permission="customers.view"><CustomersReportPage /></RoleGuard>} />
          <Route path="reports/drivers" element={<RoleGuard permission="drivers.view"><DriversReportPage /></RoleGuard>} />
          <Route path="reports/restaurants" element={<RoleGuard permission="restaurants.view"><RestaurantsReportPage /></RoleGuard>} />
          <Route path="reports/finance" element={<RoleGuard permission="finance.view"><FinanceReportPage /></RoleGuard>} />
          <Route path="support" element={<RoleGuard permission="complaints.view"><SupportTicketsPage /></RoleGuard>} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Toaster />
    </BrowserRouter>
  );
}
