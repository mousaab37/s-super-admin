import React, { lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { RequireAuth, PublicOnly } from "./routes/RequireAuth";
import { RoleGuard } from "./routes/RoleGuard";
import { Login } from "./pages/Login";
import { NotFound } from "./pages/NotFound";
import { Toaster } from "./components/ui/sonner";
import { useUIStore } from "./store/uiStore";
import { useAuthStore } from "./store/authStore";

const Dashboard = lazy(() => import("./pages/Dashboard").then((m) => ({ default: m.Dashboard })));
const OrdersPage = lazy(() => import("./pages/OrdersPage").then((m) => ({ default: m.OrdersPage })));
const RestaurantsPage = lazy(() => import("./pages/RestaurantsPage").then((m) => ({ default: m.RestaurantsPage })));
const CategoriesPage = lazy(() => import("./pages/CategoriesPage").then((m) => ({ default: m.CategoriesPage })));
const UsersPage = lazy(() => import("./pages/UsersPage").then((m) => ({ default: m.UsersPage })));
const ClientsPage = lazy(() => import("./pages/ClientsPage").then((m) => ({ default: m.ClientsPage })));
const DriversPage = lazy(() => import("./pages/DriversPage").then((m) => ({ default: m.DriversPage })));
const LiveMapPage = lazy(() => import("./pages/LiveMapPage").then((m) => ({ default: m.LiveMapPage })));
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
const RefusalCustomersPage = lazy(() => import("./pages/RefusalCustomersPage").then((m) => ({ default: m.RefusalCustomersPage })));
const DriverSettlementsPage = lazy(() => import("./pages/DriverSettlementsPage").then((m) => ({ default: m.DriverSettlementsPage })));
const AuditLogsPage = lazy(() => import("./pages/AuditLogsPage").then((m) => ({ default: m.AuditLogsPage })));
const RestaurantActivitiesPage = lazy(() => import("./pages/RestaurantActivitiesPage").then((m) => ({ default: m.RestaurantActivitiesPage })));
const DriverActivitiesPage = lazy(() => import("./pages/DriverActivitiesPage").then((m) => ({ default: m.DriverActivitiesPage })));
const ClientActivitiesPage = lazy(() => import("./pages/ClientActivitiesPage").then((m) => ({ default: m.ClientActivitiesPage })));
const RatingsPage = lazy(() => import("./pages/RatingsPage").then((m) => ({ default: m.RatingsPage })));
const ClientFaqPage = lazy(() => import("./pages/ClientFaqPage").then((m) => ({ default: m.ClientFaqPage })));
const ClientPolicyPage = lazy(() => import("./pages/ClientPolicyPage").then((m) => ({ default: m.ClientPolicyPage })));
const PromoSettingsPage = lazy(() => import("./pages/PromoSettingsPage").then((m) => ({ default: m.PromoSettingsPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const PlaceholderPage = lazy(() => import("./pages/PlaceholderPage").then((m) => ({ default: m.PlaceholderPage })));

export default function App() {
  const { theme } = useUIStore();
  const { checkSession } = useAuthStore();

  useEffect(() => {
    // Check and restore real Supabase Auth session
    checkSession();

    // Sync initial dark mode class
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme, checkSession]);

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
          <Route path="promotions" element={<RoleGuard permission="coupons.view"><CouponsPage /></RoleGuard>} />
          <Route path="coupons" element={<RoleGuard permission="coupons.view"><CouponsPage /></RoleGuard>} />
          <Route path="item-discounts" element={<RoleGuard permission="restaurant_offers.view"><ItemDiscountsPage /></RoleGuard>} />
          <Route path="restaurant-offers" element={<RoleGuard permission="restaurant_offers.view"><ItemDiscountsPage /></RoleGuard>} />
          <Route path="platform-offers" element={<RoleGuard permission="platform_offers.view"><PlatformOffersPage /></RoleGuard>} />
          <Route path="delivery-offers" element={<RoleGuard permission="platform_offers.view"><DeliveryOffersPage /></RoleGuard>} />
          <Route path="delivery-discounts" element={<RoleGuard permission="platform_offers.view"><DeliveryOffersPage /></RoleGuard>} />
          <Route path="offers" element={<RoleGuard permission="banners.view"><OffersPage /></RoleGuard>} />
          <Route path="notifications" element={<RoleGuard permission="notifications.view"><NotificationsPage /></RoleGuard>} />
          <Route path="clients" element={<RoleGuard permission="customers.view"><ClientsPage /></RoleGuard>} />
          <Route path="customers" element={<RoleGuard permission="customers.view"><ClientsPage /></RoleGuard>} />
          <Route path="refusal-customers" element={<RoleGuard permission="customers.view"><RefusalCustomersPage /></RoleGuard>} />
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
          <Route path="audit" element={<RoleGuard permission="audit.view"><AuditLogsPage /></RoleGuard>} />
          <Route path="activities/restaurants" element={<RoleGuard permission="audit.view"><RestaurantActivitiesPage /></RoleGuard>} />
          <Route path="restaurant-activities" element={<RoleGuard permission="audit.view"><RestaurantActivitiesPage /></RoleGuard>} />
          <Route path="activities/drivers" element={<RoleGuard permission="audit.view"><DriverActivitiesPage /></RoleGuard>} />
          <Route path="driver-activities" element={<RoleGuard permission="audit.view"><DriverActivitiesPage /></RoleGuard>} />
          <Route path="activities/clients" element={<RoleGuard permission="audit.view"><ClientActivitiesPage /></RoleGuard>} />
          <Route path="client-activities" element={<RoleGuard permission="audit.view"><ClientActivitiesPage /></RoleGuard>} />
          <Route path="settings" element={<RoleGuard permission="settings.view"><SettingsPage /></RoleGuard>} />
          <Route path="zones" element={<RoleGuard permission="settings.view"><PlaceholderPage title="نطاقات التوصيل والرسوم الجغرافية" /></RoleGuard>} />
          <Route path="client-app/faq" element={<RoleGuard permission="settings.edit"><ClientFaqPage /></RoleGuard>} />
          <Route path="faq" element={<RoleGuard permission="settings.edit"><ClientFaqPage /></RoleGuard>} />
          <Route path="client-app/policy" element={<RoleGuard permission="settings.edit"><ClientPolicyPage /></RoleGuard>} />
          <Route path="policy" element={<RoleGuard permission="settings.edit"><ClientPolicyPage /></RoleGuard>} />
          <Route path="system-guardrails" element={<RoleGuard permission="settings.edit"><PromoSettingsPage /></RoleGuard>} />
          <Route path="promo-settings" element={<RoleGuard permission="settings.edit"><PromoSettingsPage /></RoleGuard>} />
          <Route path="support" element={<PlaceholderPage title="تذاكر الدعم والنزاعات المباشرة" />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Toaster />
    </BrowserRouter>
  );
}
