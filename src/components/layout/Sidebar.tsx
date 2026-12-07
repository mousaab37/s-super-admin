import React, { useState, useEffect } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  LayoutDashboard,
  UtensilsCrossed,
  Bike,
  ShoppingBag,
  Users,
  UserX,
  Wallet,
  MapPin,
  Tag,
  Headphones,
  LifeBuoy,
  ShieldCheck,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Layers,
  AlertTriangle,
  FileCheck,
  UserCheck,
  Sparkles,
  Bell,
  Store,
  CircleDot,
  Percent,
  Navigation,
  Flame,
  Truck,
  Megaphone,
  Coins,
  TrendingUp,
  ScrollText,
  Workflow,
  Star,
  HelpCircle,
  FileText,
  Smartphone,
  Sliders,
  Globe,
  BarChart3,
} from "lucide-react";
import { useUIStore } from "../../store/uiStore";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../lib/roles";
import { useDebtOverview, useSettlements } from "../../features/finance/hooks/useLedger";
import { useRefusalCustomers } from "../../features/users/hooks/useRefusals";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "../ui/dropdown-menu";
import { cn } from "../../lib/utils";
import sombsLogo from "../../assets/logo.jpg";
import type { NavChildItemConfig, NavItemConfig } from "../../types";

const NAV_ITEMS: NavItemConfig[] = [
  // 1. Dashboard (Unique Standalone)
  {
    id: "dashboard",
    permission: "dashboard.view",
    titleKey: "nav.dashboard",
    path: "/",
    iconName: "LayoutDashboard",
  },
  // 2. Live Orders (Unique Standalone)
  {
    id: "live-orders",
    permission: "orders.view",
    titleKey: "nav.liveOrders",
    path: "/orders",
    iconName: "ShoppingBag",
  },
  // 3. Restaurants & Menus (Dropdown Group - includes manage, categories, commissions, coupons)
  {
    id: "restaurants-group",
    titleKey: "nav.restaurantsGroup",
    iconName: "UtensilsCrossed",
    children: [
      {
        id: "restaurants",
        permission: "restaurants.view",
        titleKey: "nav.restaurants",
        path: "/restaurants",
        iconName: "UtensilsCrossed",
      },
      {
        id: "categories",
        permission: "categories.view",
        titleKey: "nav.categories",
        path: "/categories",
        iconName: "Layers",
      },
      {
        id: "commissions",
        permission: "commissions.view",
        titleKey: "nav.commissions",
        path: "/commissions",
        iconName: "Percent",
      },
    ],
  },
  // 4. Delivery & Drivers Fleet (كباتن والتوصيل - فوق العروض والإعلانات)
  {
    id: "delivery-group",
    titleKey: "nav.deliveryGroup",
    iconName: "Bike",
    children: [
      {
        id: "drivers",
        permission: "drivers.view",
        titleKey: "nav.drivers",
        path: "/drivers",
        iconName: "Bike",
      },
      {
        id: "live-map",
        permission: "drivers.track",
        titleKey: "nav.liveMap",
        path: "/live-map",
        iconName: "Navigation",
      },
      {
        id: "vehicle-types",
        permission: "settings.view",
        titleKey: "nav.vehicleTypes",
        path: "/vehicle-types",
        iconName: "Truck",
      },
      {
        id: "delivery-zones",
        permission: "settings.view",
        titleKey: "nav.deliveryZones",
        path: "/zones",
        iconName: "MapPin",
      },
    ],
  },
  // 5. Offers & Promotions Group (الكوبونات، عروض الأصناف، عروض التوصيل، العروض الإعلانية)
  {
    id: "offers-group",
    titleKey: "nav.offersGroup",
    iconName: "Sparkles",
    children: [
      {
        id: "coupons",
        permission: "coupons.view",
        titleKey: "nav.coupons",
        path: "/coupons",
        iconName: "Tag",
      },
      {
        id: "item-discounts",
        permission: "restaurant_offers.view",
        titleKey: "nav.itemDiscounts",
        path: "/item-discounts",
        iconName: "Flame",
      },
      {
        id: "platform-offers",
        permission: "platform_offers.view",
        titleKey: "nav.platformOffers",
        path: "/platform-offers",
        iconName: "Globe",
      },
      {
        id: "delivery-offers",
        permission: "platform_offers.view",
        titleKey: "nav.deliveryOffers",
        path: "/delivery-offers",
        iconName: "Truck",
      },
      {
        id: "offers",
        permission: "banners.view",
        titleKey: "nav.adBanners",
        path: "/offers",
        iconName: "Megaphone",
      },
      {
        id: "welcome-screens",
        permission: "banners.view",
        titleKey: "nav.welcomeScreens",
        path: "/welcome-screens",
        iconName: "Smartphone",
      },
    ],
  },
  // 6. Logs Group (سجل الإدارة، قصة الطلب، سجل الكباتن، سجل المطاعم)
  {
    id: "logs-group",
    titleKey: "nav.logsGroup",
    iconName: "ScrollText",
    children: [
      {
        id: "audit-log",
        permission: "audit.view",
        titleKey: "nav.auditLogs",
        path: "/audit-log",
        iconName: "ShieldCheck",
      },
      {
        id: "order-timeline",
        permission: "audit.view",
        titleKey: "nav.orderTimeline",
        path: "/logs/order",
        iconName: "Workflow",
      },
      {
        id: "driver-log",
        permission: "audit.view",
        titleKey: "nav.driverLog",
        path: "/logs/drivers",
        iconName: "Bike",
      },
      {
        id: "restaurant-log",
        permission: "audit.view",
        titleKey: "nav.restaurantLog",
        path: "/logs/restaurants",
        iconName: "Store",
      },
    ],
  },
  // 7. Push Notifications (Standalone Tab)
  {
    id: "notifications",
    permission: "notifications.view",
    titleKey: "nav.notifications",
    path: "/notifications",
    iconName: "Bell",
  },
  // 8. Customers / Clients (Unique Standalone)
  {
    id: "clients",
    permission: "customers.view",
    titleKey: "nav.customers",
    path: "/clients",
    iconName: "Users",
  },
  // 9. Ratings Management (Unique Standalone - 5 stars only)
  {
    id: "ratings",
    permission: "ratings.view",
    titleKey: "nav.ratings",
    path: "/ratings",
    iconName: "Star",
  },
  {
    id: "support",
    permission: "complaints.view",
    titleKey: "nav.support",
    path: "/support",
    iconName: "LifeBuoy",
  },
  // 10. Client App Content Group (privacy / terms / about documents)
  {
    id: "client-app-group",
    titleKey: "nav.clientAppGroup",
    iconName: "Smartphone",
    children: [
      {
        id: "client-policy",
        permission: "settings.view",
        titleKey: "nav.clientPolicy",
        path: "/app-content/privacy",
        iconName: "FileText",
      },
      {
        id: "client-terms",
        permission: "settings.view",
        titleKey: "nav.clientTerms",
        path: "/app-content/terms",
        iconName: "FileText",
      },
      {
        id: "client-about",
        permission: "settings.view",
        titleKey: "nav.clientAbout",
        path: "/app-content/about",
        iconName: "FileText",
      },
    ],
  },
  // 8. Support Team & Staff (Unique Standalone)
  {
    id: "users",
    permission: "staff.manage",
    titleKey: "nav.users",
    path: "/users",
    iconName: "Headphones",
  },
  // Reports Group
  {
    id: "reports-group",
    titleKey: "nav.reportsGroup",
    iconName: "BarChart3",
    children: [
      {
        id: "report-customers",
        permission: "customers.view",
        titleKey: "nav.reportCustomers",
        path: "/reports/customers",
        iconName: "Users",
      },
      {
        id: "report-drivers",
        permission: "drivers.view",
        titleKey: "nav.reportDrivers",
        path: "/reports/drivers",
        iconName: "Bike",
      },
      {
        id: "report-restaurants",
        permission: "restaurants.view",
        titleKey: "nav.reportRestaurants",
        path: "/reports/restaurants",
        iconName: "Store",
      },
      {
        id: "report-finance",
        permission: "finance.view",
        titleKey: "nav.reportFinance",
        path: "/reports/finance",
        iconName: "TrendingUp",
      },
    ],
  },
  // 9. Finances & Settlements Group (مفصل إلى 3 أزرار مخصصة)
  {
    id: "finance-group",
    titleKey: "nav.financeGroup",
    iconName: "Wallet",
    children: [
      {
        id: "finance-overview",
        permission: "finance.view",
        titleKey: "nav.financeOverview",
        path: "/finance",
        iconName: "TrendingUp",
      },
      {
        id: "restaurant-settlements",
        permission: "finance.view",
        titleKey: "nav.restaurantSettlements",
        path: "/restaurant-settlements",
        iconName: "Store",
      },
      {
        id: "driver-settlements",
        permission: "finance.view",
        titleKey: "nav.driverSettlements",
        path: "/driver-settlements",
        iconName: "Coins",
      },
      {
        id: "settlement-requests",
        permission: "finance.view",
        titleKey: "nav.settlementRequests",
        path: "/settlement-requests",
        iconName: "FileCheck",
      },
      {
        id: "debt-overview",
        permission: "finance.view",
        titleKey: "nav.debtOverview",
        path: "/debt-overview",
        iconName: "AlertTriangle",
      },
    ],
  },
  // 11. System Settings (Unique Standalone)
  {
    id: "settings",
    permission: "settings.view",
    titleKey: "nav.settings",
    path: "/settings",
    iconName: "Settings",
  },
];

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  UtensilsCrossed,
  Bike,
  ShoppingBag,
  Users,
  UserX,
  Wallet,
  MapPin,
  Tag,
  Headphones,
  LifeBuoy,
  ShieldCheck,
  Settings,
  Layers,
  AlertTriangle,
  FileCheck,
  UserCheck,
  Sparkles,
  Bell,
  Store,
  CircleDot,
  Percent,
  Navigation,
  Flame,
  Truck,
  Megaphone,
  Coins,
  TrendingUp,
  ScrollText,
  Workflow,
  Star,
  HelpCircle,
  FileText,
  Smartphone,
  Sliders,
  Globe,
  BarChart3,
};

interface SidebarContentProps {
  isCollapsed?: boolean;
  onItemClick?: () => void;
}

export const SidebarContent: React.FC<SidebarContentProps> = ({
  isCollapsed = false,
  onItemClick,
}) => {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { toggleSidebar } = useUIStore();
  const { user } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const canViewFinance = hasPermission(user, "finance.view");
  const canViewCustomers = hasPermission(user, "customers.view");
  const pendingSettlements = useSettlements({ status: "pending" }, canViewFinance, 60_000).data?.length ?? 0;
  const overLimitCount =
    useDebtOverview(canViewFinance).data?.filter((row) => row.level === "over").length ?? 0;
  const blockedCustomers =
    useRefusalCustomers(canViewCustomers, 60_000).data?.filter((c) => c.ordering_blocked_at).length ?? 0;
  const itemBadge = (item: NavItemConfig) =>
    item.id === "clients" ? blockedCustomers || undefined : item.badge;
  const childBadge = (child: NavChildItemConfig) => {
    if (child.id === "settlement-requests") return pendingSettlements || undefined;
    if (child.id === "debt-overview") return overLimitCount || undefined;
    return child.badge;
  };

  // Helper: check if a child route within a group is currently active
  const isGroupChildActive = (item: NavItemConfig): boolean => {
    if (!item.children || item.children.length === 0) return false;
    return item.children.some((child) => {
      if (child.path === "/") return location.pathname === "/";
      return (
        location.pathname === child.path ||
        location.pathname.startsWith(`${child.path}/`)
      );
    });
  };

  // State for expanded accordion dropdowns
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {
      "restaurants-group": true,
      "delivery-group": true,
      "offers-group": true,
      "client-app-group": true,
      "finance-group": true,
      "reports-group": true,
    };
    return initial;
  });

  // Keep active group opened automatically upon route change
  useEffect(() => {
    NAV_ITEMS.forEach((item) => {
      if (item.children && isGroupChildActive(item)) {
        setOpenGroups((prev) => ({ ...prev, [item.id]: true }));
      }
    });
  }, [location.pathname]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const CollapseIcon = isRtl
    ? isCollapsed
      ? ChevronLeft
      : ChevronRight
    : isCollapsed
    ? ChevronRight
    : ChevronLeft;

  const canSee = (permission?: NavItemConfig["permission"]) =>
    !permission || hasPermission(user, permission);

  // A group shows only when at least one of its children is visible.
  const filteredNavItems = NAV_ITEMS.filter((item) => {
    if (item.children) return item.children.some((child) => canSee(child.permission));
    return canSee(item.permission);
  });

  return (
    <div className="flex h-full w-full flex-col select-none overflow-hidden">
      {/* Brand Header */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-border/80 shrink-0 transition-all",
          isCollapsed ? "justify-center px-0 relative" : "justify-between px-4"
        )}
      >
          {isCollapsed ? (
            <div className="flex items-center justify-center gap-1.5 w-full px-2">
              <button
                type="button"
                onClick={() => navigate("/")}
                title={t("app.name")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg overflow-hidden bg-white p-1 cursor-pointer"
              >
                <img src={sombsLogo} alt="Sombs Logo" className="w-full h-full object-contain" />
              </button>

              {/* Dedicated Expand Button neatly contained inside the collapsed sidebar header */}
              <Button
                variant="ghost"
                size="iconSm"
                type="button"
                onClick={toggleSidebar}
                title="توسيع القائمة الجانبية (Expand sidebar)"
                aria-label="Expand sidebar"
                className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent shrink-0 transition-colors cursor-pointer"
              >
                <CollapseIcon className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg overflow-hidden bg-white p-1">
                  <img src={sombsLogo} alt="Sombs Logo" className="w-full h-full object-contain" />
                </div>
                <div className="flex flex-col overflow-hidden text-start">
                  <span className="font-bold text-lg tracking-tight text-foreground truncate">
                    {t("app.name")}
                  </span>
                </div>
              </div>

              {/* Desktop Collapse Toggle */}
              <Button
                variant="ghost"
                size="iconSm"
                type="button"
                onClick={toggleSidebar}
                aria-label="Toggle sidebar collapse"
                className="hidden lg:flex text-muted-foreground hover:text-foreground shrink-0"
              >
                <CollapseIcon className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>

        {/* Navigation Items */}
        <nav
          className={cn(
            "flex-1 min-h-0 overflow-y-auto py-2 space-y-1 pb-24 overscroll-contain",
            isCollapsed ? "px-2" : "px-3"
          )}
        >
          {filteredNavItems.map((item) => {
            const Icon = iconMap[item.iconName] || LayoutDashboard;
            const badge = itemBadge(item);
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const isGroupActive = hasChildren && isGroupChildActive(item);
            const isOpen = Boolean(openGroups[item.id]);

            // Case A: Dropdown Group (Restaurants, Delivery, Marketing)
            if (hasChildren && item.children) {
              const visibleChildren = item.children.filter((child) =>
                canSee(child.permission)
              );

              // Sub-case A1: Collapsed Mode (Popout Floating DropdownMenu)
              if (isCollapsed) {
                return (
                  <DropdownMenu key={item.id}>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        title={t(item.titleKey)}
                        className={cn(
                          "flex items-center justify-center h-10 w-10 mx-auto rounded-lg transition-all relative group cursor-pointer",
                          isGroupActive
                            ? "bg-primary/15 text-primary font-semibold ring-1 ring-primary/30"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        <Icon className="h-5 w-5" />
                        {isGroupActive && (
                          <span className="absolute top-1.5 end-1.5 h-2 w-2 rounded-full bg-primary" />
                        )}
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      side={isRtl ? "left" : "right"}
                      align="start"
                      className="min-w-[12rem] p-1.5 shadow-lg border bg-card"
                    >
                      <DropdownMenuLabel className="font-bold text-xs text-foreground px-2 py-1.5 flex items-center gap-2">
                        <Icon className="h-4 w-4 text-primary" />
                        <span>{t(item.titleKey)}</span>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {visibleChildren.map((child) => {
                        const ChildIcon =
                          (child.iconName && iconMap[child.iconName]) || CircleDot;
                        const isChildCurrent =
                          location.pathname === child.path ||
                          (child.path !== "/" &&
                            location.pathname.startsWith(`${child.path}/`));

                        return (
                          <DropdownMenuItem
                            key={child.id}
                            onClick={() => {
                              navigate(child.path);
                              onItemClick?.();
                            }}
                            className={cn(
                              "cursor-pointer text-xs flex items-center gap-2 rounded-lg py-2",
                              isChildCurrent
                                ? "bg-primary text-primary-foreground font-semibold"
                                : ""
                            )}
                          >
                            <ChildIcon className="h-4 w-4 shrink-0" />
                            <span className="truncate flex-1">{t(child.titleKey)}</span>
                            {childBadge(child) && (
                              <span className="text-xs px-1.5 py-0.5 rounded-md bg-primary/20">
                                {childBadge(child)}
                              </span>
                            )}
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                );
              }

              // Sub-case A2: Expanded Mode (Collapsible Accordion Dropdown)
              return (
                <div key={item.id} className="space-y-1">
                  {/* Group Dropdown Trigger */}
                  <button
                    type="button"
                    onClick={() => toggleGroup(item.id)}
                    className={cn(
                      "w-full flex items-center justify-between rounded-lg text-sm font-medium transition-all group px-3 py-2 cursor-pointer select-none",
                      isGroupActive
                        ? "bg-accent/70 text-foreground font-semibold"
                        : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                    )}
                  >
                    <div className="flex items-center gap-3 truncate">
                      <Icon
                        className={cn(
                          "h-5 w-5 shrink-0 transition-colors",
                          isGroupActive
                            ? "text-primary"
                            : "text-muted-foreground group-hover:text-foreground"
                        )}
                      />
                      <span className="truncate text-start">{t(item.titleKey)}</span>
                    </div>

                    <div className="flex items-center gap-1.5 ms-2 shrink-0">
                      {isGroupActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      )}
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 text-muted-foreground transition-transform duration-200",
                          isOpen ? "rotate-180 text-foreground" : ""
                        )}
                      />
                    </div>
                  </button>

                  {/* Dropdown Children Links */}
                  {isOpen && (
                    <div className="ps-3.5 pe-1 py-0.5 space-y-1 ms-3 border-s-2 border-border/60 transition-all">
                      {visibleChildren.map((child) => {
                        const ChildIcon =
                          (child.iconName && iconMap[child.iconName]) || CircleDot;

                        return (
                          <NavLink
                            key={child.id}
                            to={child.path}
                            onClick={onItemClick}
                            className={({ isActive }) =>
                              cn(
                                "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all select-none group",
                                isActive
                                  ? "bg-primary text-primary-foreground font-semibold"
                                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
                              )
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <ChildIcon
                                  className={cn(
                                    "h-4 w-4 shrink-0 transition-colors",
                                    isActive
                                      ? "text-primary-foreground"
                                      : "text-muted-foreground group-hover:text-foreground"
                                  )}
                                />
                                <span className="truncate flex-1 text-start">
                                  {t(child.titleKey)}
                                </span>
                                {childBadge(child) && (
                                  <span className="text-xs font-semibold px-1.5 py-0.5 rounded-md bg-primary/20 text-primary">
                                    {childBadge(child)}
                                  </span>
                                )}
                              </>
                            )}
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            // Case B: Unique Standalone Item (Dashboard, Live Orders, Customers, Users, Finances, etc.)
            return (
              <NavLink
                key={item.id}
                to={item.path || "/"}
                onClick={onItemClick}
                title={isCollapsed ? t(item.titleKey) : undefined}
                className={({ isActive }) =>
                  cn(
                    "flex items-center rounded-lg text-sm font-medium transition-all group relative select-none",
                    isCollapsed
                      ? "justify-center h-9 w-9 mx-auto px-0"
                      : "gap-3 px-3 py-2",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-primary/20 font-semibold"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={cn(
                        "h-5 w-5 shrink-0 transition-colors",
                        isActive
                          ? "text-primary-foreground"
                          : "text-muted-foreground group-hover:text-foreground"
                      )}
                    />
                    {!isCollapsed && (
                      <span className="truncate flex-1 text-start">
                        {t(item.titleKey)}
                      </span>
                    )}

                    {!isCollapsed && badge && (
                      <span
                        className={cn(
                          "ms-auto text-xs font-semibold px-2 py-0.5 rounded-md shrink-0",
                          isActive
                            ? "bg-white/20 text-white"
                            : typeof badge === "number"
                            ? "bg-primary/15 text-primary dark:bg-primary/25"
                            : "bg-success/15 text-success"
                        )}
                      >
                        {badge}
                      </span>
                    )}

                    {isCollapsed && badge && (
                      <span className="absolute top-1.5 end-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-card" />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
    </div>
  );
};

export const Sidebar: React.FC = () => {
  const { isSidebarCollapsed } = useUIStore();

  return (
    <aside
      className={cn(
        "fixed top-0 bottom-0 z-50 hidden lg:flex flex-col border-e border-border bg-card transition-all duration-300 ease-in-out start-0 h-screen max-h-screen overflow-hidden",
        isSidebarCollapsed ? "w-20" : "w-64"
      )}
    >
      <SidebarContent isCollapsed={isSidebarCollapsed} />
    </aside>
  );
};
