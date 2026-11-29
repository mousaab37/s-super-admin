import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Percent,
  TrendingUp,
  Store,
  Search,
  RefreshCw,
  SlidersHorizontal,
  ShieldAlert,
  History,
  CheckCircle2,
  ArrowUpRight,
  ExternalLink,
  Coins,
  Building2,
} from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { StatusBadge } from "../components/shared/StatusBadge";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { FilterBar } from "../components/shared/FilterBar";
import { CommissionRateModal } from "../features/restaurants/components/CommissionRateModal";
import { restaurantsSupabaseApi } from "../features/restaurants/api/restaurantsSupabaseApi";
import { supabase } from "../lib/supabase/client";
import { useAuthStore } from "../store/authStore";
import { formatCurrency, formatDate } from "../lib/utils";
import type { Restaurant } from "../types";
import { isSuperAdmin as checkSuperAdmin } from "../lib/roles";

interface CommissionLogRow {
  id: string;
  actor_id: string | null;
  reason: string | null;
  before_data: any;
  after_data: any;
  created_at: string;
  actorName: string | null;
}

export const CommissionsPage: React.FC = () => {
  const { user } = useAuthStore();

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [commissionLogs, setCommissionLogs] = useState<CommissionLogRow[]>([]);
  const [logsError, setLogsError] = useState(false);
  const [tierFilter, setTierFilter] = useState<"all" | "high" | "standard" | "low">("all");

  // Modal state
  const [isCommissionModalOpen, setIsCommissionModalOpen] = useState(false);
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null);

  const isSuperAdmin = checkSuperAdmin(user);

  const loadLogs = useCallback(async () => {
    // الدعم لا يقرأ audit_log
    if (!isSuperAdmin) {
      setCommissionLogs([]);
      return;
    }
    setLogsError(false);
    const { data, error } = await supabase
      .from("audit_log")
      .select("id, actor_id, reason, before_data, after_data, created_at")
      .eq("action", "restaurant.commission_updated")
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) {
      console.warn("Failed to load commission audit log:", error);
      setLogsError(true);
      setCommissionLogs([]);
      return;
    }

    const rows = (data || []) as any[];
    const actorIds = Array.from(new Set(rows.map((r) => r.actor_id).filter(Boolean)));
    const names = new Map<string, string>();
    if (actorIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", actorIds);
      for (const p of profiles || []) names.set(String(p.id), p.full_name || "");
    }

    setCommissionLogs(
      rows.map((r) => ({
        id: String(r.id),
        actor_id: r.actor_id ?? null,
        reason: r.reason ?? null,
        before_data: r.before_data,
        after_data: r.after_data,
        created_at: r.created_at,
        actorName: r.actor_id ? names.get(String(r.actor_id)) || null : null,
      }))
    );
  }, [isSuperAdmin]);

  // Load restaurants from Supabase only
  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await restaurantsSupabaseApi.getRestaurants();
      if (res.error) {
        setLoadError(res.error?.message || "تعذّر تحميل المطاعم");
        setRestaurants([]);
      } else {
        setRestaurants(res.data || []);
      }
    } catch (err: any) {
      setLoadError(err?.message || "تعذّر تحميل المطاعم");
      setRestaurants([]);
    } finally {
      setIsLoading(false);
    }
    loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Financial statistics
  const stats = useMemo(() => {
    if (restaurants.length === 0) {
      return {
        avgRate: 15,
        maxRate: 15,
        minRate: 15,
        customCount: 0,
      };
    }

    const rates = restaurants.map((r) => r.commissionRate || 15);
    const sum = rates.reduce((a, b) => a + b, 0);
    const avgRate = Number((sum / rates.length).toFixed(1));
    const maxRate = Math.max(...rates);
    const minRate = Math.min(...rates);
    const customCount = rates.filter((r) => r !== 15).length;

    return { avgRate, maxRate, minRate, customCount };
  }, [restaurants]);

  // Filtered restaurants
  const filteredRestaurants = useMemo(() => {
    return restaurants.filter((r) => {
      const rate = r.commissionRate || 15;
      if (tierFilter === "high") return rate >= 18;
      if (tierFilter === "standard") return rate === 15;
      if (tierFilter === "low") return rate < 15;
      return true;
    });
  }, [restaurants, tierFilter]);

  const handleOpenCommission = (rst: Restaurant) => {
    setSelectedRestaurant(rst);
    setIsCommissionModalOpen(true);
  };

  const columns: ColumnDef<Restaurant>[] = [
    {
      id: "name",
      header: "المطعم",
      enableSorting: false,
      accessorFn: (r) => r.restaurantName,
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.restaurantName}</span>,
    },
    {
      id: "minimumOrder",
      header: "الحد الأدنى",
      enableGlobalFilter: false,
      meta: { align: "end" },
      accessorFn: (r) => r.minimumOrder || 15,
      cell: ({ row }) => formatCurrency(row.original.minimumOrder || 15),
    },
    {
      id: "rate",
      header: "العمولة",
      enableGlobalFilter: false,
      meta: { align: "end" },
      accessorFn: (r) => r.commissionRate || 15,
      cell: ({ row }) => `${row.original.commissionRate || 15}%`,
    },
    {
      id: "status",
      header: "الحالة",
      enableSorting: false,
      enableGlobalFilter: false,
      accessorFn: (r) => (r.isActive ? "نشط" : "معطّل"),
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.isActive ? "active" : "inactive"}
          customLabel={row.original.isActive ? "نشط" : "معطّل"}
          showIcon={false}
        />
      ),
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableGlobalFilter: false,
      meta: { align: "end" },
      cell: ({ row }) => (
        <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" onClick={() => handleOpenCommission(row.original)}>
            تعديل العمولة
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="إدارة ونسب عمولات المطاعم (Commission Rates)"
        subtitle="المصدر الأساسي لأرباح منصة سومبز: ضبط وتعديل نسبة العمولة المقتطعة لكل مطعم شريك، مع تسجيل كافة التعديلات في سجل الرقابة."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={isLoading}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>تحديث البيانات</span>
          </Button>
        }
      />


      <DataTable
        columns={columns}
        data={filteredRestaurants}
        isLoading={isLoading}
        isError={Boolean(loadError)}
        errorMessage="تعذّر تحميل المطاعم."
        searchPlaceholder="ابحث باسم المطعم..."
        emptyTitle={restaurants.length === 0 ? "لا توجد مطاعم بعد" : "لم يتم العثور على أي مطاعم مطابقة لبحثك."}
        toolbarExtra={
          <>
            {loadError && (
              <Button variant="outline" size="sm" onClick={loadData} className="gap-1.5 text-xs">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة</span>
              </Button>
            )}
            <FilterBar<"all" | "high" | "standard" | "low">
              value={tierFilter}
              onChange={setTierFilter}
              size="sm"
              options={[
                { id: "all", label: "الكل", count: restaurants.length },
                {
                  id: "high",
                  label: "مرتفعة (≥ 18%)",
                  count: restaurants.filter((r) => (r.commissionRate || 15) >= 18).length,
                },
                {
                  id: "standard",
                  label: "القياسية (15%)",
                  count: restaurants.filter((r) => (r.commissionRate || 15) === 15).length,
                },
                {
                  id: "low",
                  label: "تفضيلية (< 15%)",
                  count: restaurants.filter((r) => (r.commissionRate || 15) < 15).length,
                },
              ]}
            />
          </>
        }
      />

      {/* Audit Log Trail for Commission Changes */}
      <Card className="border shadow-none">
        <CardHeader className="pb-3 border-b">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm font-bold">
              سجل التدقيق والرقابة لتعديلات العمولات
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            توثيق إلزامي لكافة القرارات الإدارية الخاصة بنسب عمولات المنصة
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {!isSuperAdmin ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              السجل متاح للمشرف العام فقط
            </div>
          ) : logsError ? (
            <div className="py-8 flex flex-col items-center gap-3 text-xs text-muted-foreground">
              <span>تعذّر تحميل سجل التعديلات</span>
              <Button variant="outline" size="sm" onClick={loadLogs} className="gap-1.5 text-xs">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة</span>
              </Button>
            </div>
          ) : commissionLogs.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              لا توجد تعديلات مسجلة بعد.
            </div>
          ) : (
            <div className="divide-y divide-border/60 text-xs">
              {commissionLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-muted/20"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground">
                        {log.after_data?.restaurant_name || "—"}
                      </span>
                      <span className="text-muted-foreground">←</span>
                      <Badge variant="outline" className="text-xs tabular-nums">
                        من {String(log.before_data?.commission_rate ?? "—")}% إلى{" "}
                        {String(log.after_data?.commission_rate ?? "—")}%
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">السبب:</span>{" "}
                      {log.reason || "—"}
                    </p>
                  </div>

                  <div className="text-end shrink-0 text-muted-foreground text-[11px] font-mono">
                    <p className="font-semibold text-foreground">{log.actorName || "—"}</p>
                    <p>{formatDate(log.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Commission Rate Modal */}
      <CommissionRateModal
        isOpen={isCommissionModalOpen}
        onClose={() => {
          setIsCommissionModalOpen(false);
          setSelectedRestaurant(null);
          loadData();
        }}
        restaurant={selectedRestaurant}
      />
    </div>
  );
};
