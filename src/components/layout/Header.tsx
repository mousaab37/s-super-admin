import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Menu,
  Sun,
  Moon,
  Globe,
  Bell,
  LogOut,
  User,
  ShieldCheck,
  Search,
  Check,
  Volume2,
  VolumeX,
  X,
  UtensilsCrossed,
  ShoppingBag,
  Bike,
} from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useUIStore } from "../../store/uiStore";
import { useNotificationsStore } from "../../store/notificationsStore";
import { setAppLanguage } from "../../lib/i18n";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Avatar } from "../ui/avatar";
import sombsLogo from "../../assets/logo.jpg";
import { StatusBadge } from "../shared/StatusBadge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Badge } from "../../components/ui/badge";
import { ROLE_LABELS, hasPermission } from "../../lib/roles";
import { useOrderingStatus } from "../../features/ordering/hooks/useOrdering";
import { reasonText, untilText } from "../../features/ordering/statusText";
import { useQuickSearch, QUICK_SEARCH_MIN_CHARS } from "../../features/search/api/quickSearchApi";
import { ORDER_STATUS_LABELS_AR } from "../../features/orders/statusLabels";
import type { OrderStatus } from "../../features/orders/types";

interface HeaderProps {
  onMobileMenuToggle: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMobileMenuToggle }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useUIStore();
  const { isSoundMuted, toggleSoundMute } = useNotificationsStore();
  const orderingQ = useOrderingStatus();
  const ordering = orderingQ.isError ? undefined : orderingQ.data;
  const canViewSettings = hasPermission(user, "settings.view");
  const canViewAudit = hasPermission(user, "audit.view");

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Close search popover on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const trimmedQuery = searchQuery.trim();
  const quick = useQuickSearch(searchQuery);
  const totalResults = quick.data
    ? quick.data.restaurants.length + quick.data.drivers.length + quick.data.orders.length
    : 0;

  const go = (path: string) => {
    navigate(path);
    setIsSearchOpen(false);
    setSearchQuery("");
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedQuery) return;

    const d = quick.data;
    if (d && d.restaurants.length > 0) {
      navigate(`/restaurants?search=${encodeURIComponent(trimmedQuery)}`);
    } else if (d && d.drivers.length > 0) {
      navigate(`/drivers?search=${encodeURIComponent(trimmedQuery)}`);
    } else {
      navigate(`/orders?search=${encodeURIComponent(trimmedQuery)}`);
    }
    setIsSearchOpen(false);
    setSearchQuery("");
  };

  const handleLanguageChange = (lang: "ar" | "en") => {
    setAppLanguage(lang);
    toast.success(lang === "ar" ? "تم تحويل اللغة إلى العربية" : "Switched to English");
  };

  const handleLogout = () => {
    logout();
    toast.info(t("auth.logoutSuccess"));
  };

  return (
    <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-between border-b border-border bg-card px-4 sm:px-6">
      {/* Left / Start Section: Hamburger & Search */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="iconSm"
          onClick={onMobileMenuToggle}
          className="lg:hidden text-muted-foreground hover:text-foreground"
          aria-label="Toggle menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Mobile Brand Logo */}
        <div className="flex items-center gap-2 lg:hidden">
          <div className="h-8 w-8 rounded-lg overflow-hidden bg-white p-0.5 shrink-0">
            <img src={sombsLogo} alt="Sombs Logo" className="w-full h-full object-contain" />
          </div>
          <span className="font-bold text-sm tracking-tight text-foreground truncate">
            {t("app.name")}
          </span>
        </div>

        {/* Global Active Quick Search Input */}
        <div ref={searchContainerRef} className="relative hidden md:flex items-center w-64 lg:w-80">
          <form onSubmit={handleSearchSubmit} className="w-full relative">
            <Search className="absolute start-3 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onFocus={() => {
                if (searchQuery.trim()) setIsSearchOpen(true);
              }}
              placeholder="بحث سريع (مطاعم، كباتن، طلبات)..."
              className="h-9 w-full rounded-lg ps-9 pe-8 text-xs border-border hover:border-primary/40 focus:border-primary focus:ring-1 focus:ring-primary/20 text-foreground transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setIsSearchOpen(false);
                }}
                className="absolute end-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </form>

          {/* Quick Search Popover Result Dropdown */}
          {isSearchOpen && trimmedQuery && (
            <div className="absolute top-full start-0 mt-2 w-80 sm:w-96 rounded-lg border border-border bg-popover p-2 shadow-lg z-50 text-start">
              {trimmedQuery.length < QUICK_SEARCH_MIN_CHARS ? (
                <div className="p-4 text-center text-xs text-muted-foreground">اكتب حرفين على الأقل</div>
              ) : quick.isError ? (
                <div className="p-4 text-center text-xs text-destructive">تعذّر البحث، حاول مرة أخرى</div>
              ) : quick.isLoading || quick.pending || !quick.data ? (
                <div className="p-4 text-center text-xs text-muted-foreground">جارٍ البحث...</div>
              ) : totalResults === 0 ? (
                <div className="p-4 text-center text-xs text-muted-foreground">لا نتائج</div>
              ) : (
                <div className="space-y-2">
                  {quick.data.restaurants.length > 0 && (
                    <div>
                      <div className="text-xs font-bold text-muted-foreground px-2 py-0.5 flex items-center gap-1">
                        <UtensilsCrossed className="w-3 h-3 text-primary" />
                        <span>المطاعم</span>
                      </div>
                      {quick.data.restaurants.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => go(`/restaurants?search=${encodeURIComponent(r.name)}`)}
                          className="flex w-full items-center gap-2.5 p-2 rounded-lg hover:bg-muted text-start transition-colors"
                        >
                          <p className="min-w-0 flex-1 text-xs font-semibold text-foreground truncate">{r.name}</p>
                          {!r.isActive && <Badge variant="secondary">غير نشط</Badge>}
                        </button>
                      ))}
                    </div>
                  )}

                  {quick.data.drivers.length > 0 && (
                    <div className="pt-1 border-t">
                      <div className="text-xs font-bold text-muted-foreground px-2 py-0.5 flex items-center gap-1">
                        <Bike className="w-3 h-3 text-primary" />
                        <span>الكباتن</span>
                      </div>
                      {quick.data.drivers.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => go(`/drivers?search=${encodeURIComponent(d.name)}`)}
                          className="flex w-full items-center gap-2.5 p-2 rounded-lg hover:bg-muted text-start transition-colors"
                        >
                          <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                            {d.name.charAt(0)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-foreground truncate">{d.name}</p>
                            <p className="text-xs text-muted-foreground truncate font-mono" dir="ltr">{d.phone}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {quick.data.orders.length > 0 && (
                    <div className="pt-1 border-t">
                      <div className="text-xs font-bold text-muted-foreground px-2 py-0.5 flex items-center gap-1">
                        <ShoppingBag className="w-3 h-3 text-primary" />
                        <span>الطلبات</span>
                      </div>
                      {quick.data.orders.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() =>
                            go(
                              canViewAudit
                                ? `/logs/order?order=${encodeURIComponent(o.orderNumber)}`
                                : `/orders?search=${encodeURIComponent(o.orderNumber)}`,
                            )
                          }
                          className="flex w-full items-center gap-2.5 p-2 rounded-lg hover:bg-muted text-start transition-colors"
                        >
                          <p className="min-w-0 flex-1 text-xs font-semibold text-foreground font-mono">#{o.orderNumber}</p>
                          <Badge variant="secondary">
                            {ORDER_STATUS_LABELS_AR[o.status as OrderStatus] ?? o.status}
                          </Badge>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right / End Section: Language, Theme, Notifications, User Menu */}
      <div className="flex items-center gap-2">
        {/* Ordering platform status */}
        {ordering && (
          <button
            type="button"
            disabled={!canViewSettings}
            onClick={() => navigate("/settings?tab=ordering")}
            title={
              ordering.accepting
                ? "المنصة تستقبل الطلبات"
                : `${reasonText(ordering)}${ordering.message ? ` — ${ordering.message}` : ""} — ${untilText(ordering)}`
            }
            className={`flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-medium border ${
              ordering.accepting
                ? "border-success/30 bg-success-soft text-success"
                : "border-destructive/30 bg-destructive/5 text-destructive"
            } ${canViewSettings ? "cursor-pointer" : "cursor-default"}`}
          >
            <span className={`w-2 h-2 rounded-full ${ordering.accepting ? "bg-success" : "bg-destructive"}`} />
            {ordering.accepting ? (
              <span className="hidden md:inline">تستقبل الطلبات</span>
            ) : (
              <span className="hidden md:flex flex-col items-start leading-tight text-start">
                <span>الطلبات متوقفة</span>
                <span className="text-[10px] font-normal opacity-80">
                  {reasonText(ordering)} · {untilText(ordering)}
                </span>
              </span>
            )}
          </button>
        )}

        {/* Language Switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 px-2.5 h-9 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <Globe className="h-4 w-4" />
              <span>{i18n.language === "ar" ? "العربية" : "English"}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            <DropdownMenuItem
              onClick={() => handleLanguageChange("ar")}
              className="justify-between"
            >
              <span>العربية (RTL)</span>
              {i18n.language === "ar" && <Check className="h-4 w-4 text-primary" />}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleLanguageChange("en")}
              className="justify-between"
            >
              <span>English (LTR)</span>
              {i18n.language === "en" && <Check className="h-4 w-4 text-primary" />}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Audio Alert Toggle */}
        <Button
          variant="ghost"
          size="iconSm"
          onClick={toggleSoundMute}
          aria-label="Toggle Audio Alerts"
          className="text-muted-foreground hover:text-foreground"
          title={isSoundMuted ? "تفعيل التنبيه الصوتي للطلبات" : "كتم صوت تنبيهات الطلبات"}
        >
          {isSoundMuted ? (
            <VolumeX className="h-4 w-4 text-muted-foreground" />
          ) : (
            <Volume2 className="h-4 w-4 text-primary" />
          )}
        </Button>

        {/* Theme Toggle Button */}
        <Button
          variant="ghost"
          size="iconSm"
          onClick={toggleTheme}
          aria-label="Toggle Theme"
          className="text-muted-foreground hover:text-foreground"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4 text-warning" />
          ) : (
            <Moon className="h-4 w-4 text-muted-foreground" />
          )}
        </Button>

        {/* Notifications Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="iconSm"
              className="relative text-muted-foreground hover:text-foreground"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-2">
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="font-semibold text-sm">التنبيهات المباشرة</span>
            </div>
            <DropdownMenuSeparator />
            <div className="py-6 text-center text-xs text-muted-foreground">
              لا توجد تنبيهات
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="h-6 w-px bg-border/80 mx-1 hidden sm:block" />

        {/* User Menu Dropdown */}
        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-accent/70 transition-colors cursor-pointer focus:outline-none"
              >
                <Avatar
                  src={user.avatarUrl}
                  fallback={user.fullName.slice(0, 2)}
                  size="sm"
                />
                <div className="hidden sm:flex flex-col text-start">
                  <span className="text-xs font-semibold leading-tight text-foreground truncate max-w-[120px]">
                    {user.fullName}
                  </span>
                  <span className="text-xs text-muted-foreground truncate">
                    {ROLE_LABELS[user.role]}
                  </span>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal text-start">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-semibold leading-none">{user.fullName}</p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {user.email}
                  </p>
                  <div className="pt-1">
                    <StatusBadge status={user.role} customLabel={ROLE_LABELS[user.role]} showIcon={false} />
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-start gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <span>الملف الشخصي</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="text-start gap-2">
                <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                <span>صلاحيات الحساب</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleLogout}
                className="text-destructive focus:text-destructive focus:bg-destructive/10 text-start gap-2"
              >
                <LogOut className="h-4 w-4" />
                <span>{t("auth.signOut")}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
};
