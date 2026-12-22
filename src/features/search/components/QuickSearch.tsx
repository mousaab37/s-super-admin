import React, { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";
import { NAV_ITEMS } from "../../../components/layout/Sidebar";
import { Badge } from "../../../components/ui/badge";
import { Input } from "../../../components/ui/input";
import { hasPermission } from "../../../lib/roles";
import { matchesSearch } from "../../../lib/utils";
import { useAuthStore } from "../../../store/authStore";
import { ARCHIVE_STATUSES } from "../../orders/api/ordersApi";
import { ORDER_STATUS_LABELS_AR } from "../../orders/statusLabels";
import type { OrderStatus } from "../../orders/types";
import { useQuickSearch, QUICK_SEARCH_MIN_CHARS } from "../api/quickSearchApi";

interface ResultItem {
  key: string;
  title: string;
  path: string;
  subtitle?: string;
  badge?: string;
  ltr?: boolean;
}

const MAX_LOCAL_RESULTS = 5;

/** بحث الهيدر: ينتقل مباشرة إلى شاشة أو إعداد أو سجل (Ctrl+K) */
export const QuickSearch: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      // code وليس key: يعمل مع لوحة المفاتيح العربية أيضاً
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const trimmed = query.trim();
  const isLongEnough = trimmed.length >= QUICK_SEARCH_MIN_CHARS;
  const quick = useQuickSearch(query);
  const isServerPending = quick.isLoading || quick.pending;
  const records = isServerPending ? undefined : quick.data;

  const canViewAudit = hasPermission(user, "audit.view");
  // يُحمَّل عند أول بحث فقط كي تبقى صفحة الإعدادات خارج الحزمة الرئيسية
  const settingsIndex = useQuery({
    queryKey: ["settings-search-index"],
    queryFn: () => import("../../../pages/SettingsPage").then((m) => m.SETTINGS_SEARCH_INDEX),
    enabled: isLongEnough && hasPermission(user, "settings.view"),
    staleTime: Infinity,
  });

  const pages: ResultItem[] = NAV_ITEMS.flatMap((item) =>
    (item.children ?? [item]).map((page) => ({ page, group: item.children ? t(item.titleKey) : undefined })),
  )
    .filter(
      ({ page, group }) =>
        page.path &&
        (!page.permission || hasPermission(user, page.permission)) &&
        matchesSearch(query, t(page.titleKey), group),
    )
    .map(({ page, group }) => ({ key: page.id, title: t(page.titleKey), subtitle: group, path: page.path! }));

  const settings: ResultItem[] = (settingsIndex.data ?? [])
    .filter((s) => matchesSearch(query, s.label, s.section))
    .map((s) => ({ key: `${s.tab}-${s.label}`, title: s.label, subtitle: s.section, path: `/settings?tab=${s.tab}` }));

  const sections: { label: string; items: ResultItem[] }[] = [
    { label: "الشاشات", items: pages.slice(0, MAX_LOCAL_RESULTS) },
    {
      label: "الطلبات",
      items: (records?.orders ?? []).map((o) => ({
        key: o.id,
        title: `#${o.orderNumber}`,
        ltr: true,
        badge: ORDER_STATUS_LABELS_AR[o.status as OrderStatus] ?? o.status,
        path: canViewAudit
          ? `/logs/order?order=${encodeURIComponent(o.orderNumber)}`
          : `/orders?${ARCHIVE_STATUSES.includes(o.status as OrderStatus) ? "tab=archive&" : ""}search=${encodeURIComponent(o.orderNumber)}`,
      })),
    },
    {
      label: "الزبائن",
      items: (records?.customers ?? []).map((c) => ({
        key: c.id,
        title: c.name || "—",
        subtitle: c.phone,
        path: `/clients?customer=${encodeURIComponent(c.id)}`,
      })),
    },
    {
      label: "المطاعم",
      items: (records?.restaurants ?? []).map((r) => ({
        key: r.id,
        title: r.name,
        badge: r.isActive ? undefined : "غير نشط",
        path: `/restaurants?search=${encodeURIComponent(r.name)}`,
      })),
    },
    {
      label: "الكباتن",
      items: (records?.drivers ?? []).map((d) => ({
        key: d.id,
        title: d.name,
        subtitle: d.phone,
        path: `/drivers?search=${encodeURIComponent(d.name)}`,
      })),
    },
    { label: "الإعدادات", items: settings.slice(0, MAX_LOCAL_RESULTS) },
  ].filter((s) => s.items.length > 0);

  const go = (path: string) => {
    navigate(path);
    setIsOpen(false);
    setQuery("");
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setIsOpen(false);
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const stops = Array.from(
      containerRef.current?.querySelectorAll<HTMLElement>("input, [data-search-result]") ?? [],
    );
    const next = stops[stops.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1)];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  };

  return (
    <div
      ref={containerRef}
      onKeyDown={handleKeyDown}
      className="relative hidden md:flex items-center w-72 lg:w-96"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isLongEnough && sections[0]) go(sections[0].items[0].path);
        }}
        className="w-full relative"
      >
        <Search className="absolute start-3 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="ابحث عن شاشة، طلب، زبون، هاتف... (Ctrl+K)"
          aria-label="البحث العام"
          className="h-9 w-full rounded-lg bg-background ps-9 pe-8 text-xs border-border text-foreground transition-all"
        />
        {query && (
          <button
            type="button"
            aria-label="مسح البحث"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="absolute end-2.5 top-2.5 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </form>

      {isOpen && trimmed && (
        <div className="absolute top-full start-0 mt-2 w-full max-h-[70vh] overflow-y-auto rounded-lg border border-border bg-popover text-popover-foreground p-2 z-50 text-start">
          {!isLongEnough ? (
            <p className="p-4 text-center text-xs text-muted-foreground">اكتب حرفين على الأقل</p>
          ) : (
            <>
              {sections.map((section) => (
                <div key={section.label} className="pb-1 mb-1 border-b last:border-0 last:mb-0">
                  <p className="px-2 py-1 text-xs font-medium text-muted-foreground">{section.label}</p>
                  {section.items.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      data-search-result
                      onClick={() => go(item.path)}
                      className="flex w-full items-center gap-2.5 rounded-md p-2 text-start transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-foreground truncate">
                          {item.ltr ? <bdi dir="ltr">{item.title}</bdi> : item.title}
                        </span>
                        {item.subtitle && (
                          <span className="block text-xs text-muted-foreground truncate">
                            <bdi dir="ltr">{item.subtitle}</bdi>
                          </span>
                        )}
                      </span>
                      {item.badge && <Badge variant="secondary">{item.badge}</Badge>}
                    </button>
                  ))}
                </div>
              ))}
              {quick.isError ? (
                <p className="p-3 text-center text-xs text-destructive">تعذّر البحث في السجلات، حاول مرة أخرى</p>
              ) : isServerPending ? (
                <p className="p-3 text-center text-xs text-muted-foreground">جارٍ البحث...</p>
              ) : (
                sections.length === 0 && <p className="p-3 text-center text-xs text-muted-foreground">لا نتائج</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
