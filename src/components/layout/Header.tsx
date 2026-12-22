import React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Menu,
  Globe,
  LogOut,
  Check,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useNotificationsStore } from "../../store/notificationsStore";
import { setAppLanguage } from "../../lib/i18n";
import { Button } from "../ui/button";
import { Avatar } from "../ui/avatar";
import sombsLogo from "../../assets/logo.jpg";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { ROLE_LABELS, hasPermission } from "../../lib/roles";
import { useOrderingStatus } from "../../features/ordering/hooks/useOrdering";
import { reasonText, untilText } from "../../features/ordering/statusText";
import { QuickSearch } from "../../features/search/components/QuickSearch";

interface HeaderProps {
  onMobileMenuToggle: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMobileMenuToggle }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { isSoundMuted, toggleSoundMute } = useNotificationsStore();
  const orderingQ = useOrderingStatus();
  const ordering = orderingQ.isError ? undefined : orderingQ.data;
  const canViewSettings = hasPermission(user, "settings.view");

  const handleLanguageChange = (lang: "ar" | "en") => {
    setAppLanguage(lang);
    toast.success(lang === "ar" ? "تم تحويل اللغة إلى العربية" : "Switched to English");
  };

  const handleLogout = () => {
    logout();
    toast.info(t("auth.logoutSuccess"));
  };

  return (
    <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-between bg-primary px-4 text-primary-foreground sm:px-6">
      {/* Left / Start Section: Hamburger & Search */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="iconSm"
          onClick={onMobileMenuToggle}
          className="h-10 w-10 lg:hidden text-primary-foreground hover:bg-white/10 hover:text-primary-foreground"
          aria-label="Toggle menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Mobile Brand Logo */}
        <div className="flex items-center gap-2 lg:hidden">
          <div className="h-8 w-8 rounded-md overflow-hidden bg-background border border-border p-0.5 shrink-0">
            <img src={sombsLogo} alt="Sombs Logo" className="w-full h-full object-contain" />
          </div>
          <span className="font-bold text-sm tracking-tight text-primary-foreground truncate">
            {t("app.name")}
          </span>
        </div>

        <QuickSearch />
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
            className={`flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-medium border bg-background ${
              ordering.accepting
                ? "border-success/30 text-success-strong"
                : "border-destructive/30 text-destructive"
            } ${canViewSettings ? "cursor-pointer" : "cursor-default"}`}
          >
            <span className={`w-2 h-2 rounded-full ${ordering.accepting ? "bg-success" : "bg-destructive"}`} />
            {ordering.accepting ? (
              <span className="hidden md:inline">تستقبل الطلبات</span>
            ) : (
              <span className="hidden md:flex flex-col items-start leading-tight text-start">
                <span>الطلبات متوقفة</span>
                <span className="text-xs font-normal">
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
              size="iconSm"
              aria-label={i18n.language === "ar" ? "اللغة: العربية" : "Language: English"}
              title={i18n.language === "ar" ? "العربية" : "English"}
              className="h-10 w-10 text-primary-foreground hover:bg-white/10 hover:text-primary-foreground"
            >
              <Globe className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            <DropdownMenuItem
              onClick={() => handleLanguageChange("ar")}
              className="justify-between"
            >
              <span>العربية</span>
              {i18n.language === "ar" && <Check className="h-4 w-4 text-primary" />}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleLanguageChange("en")}
              className="justify-between"
            >
              <span>English</span>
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
          className="h-10 w-10 text-primary-foreground hover:bg-white/10 hover:text-primary-foreground"
          title={isSoundMuted ? "تفعيل التنبيه الصوتي للطلبات" : "كتم صوت تنبيهات الطلبات"}
        >
          {isSoundMuted ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </Button>

        <div className="h-6 w-px bg-white/30 mx-1 hidden sm:block" />

        {/* User Menu Dropdown */}
        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-white/10 transition-colors cursor-pointer focus:outline-none"
              >
                <Avatar
                  src={user.avatarUrl}
                  fallback={user.fullName.slice(0, 2)}
                  size="sm"
                />
                <div className="hidden sm:flex flex-col text-start">
                  <span className="text-xs font-semibold leading-tight text-primary-foreground truncate max-w-[120px]">
                    {user.fullName}
                  </span>
                  <span className="text-xs text-primary-foreground/80 truncate">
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
                </div>
              </DropdownMenuLabel>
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
