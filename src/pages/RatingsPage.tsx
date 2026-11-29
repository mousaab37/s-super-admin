import React, { useState, useEffect, useMemo, useCallback } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { Star, Store, RefreshCw, AlertTriangle, Award, ThumbsUp, Info } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { MetricCard } from "../components/shared/MetricCard";
import { DataTable } from "../components/shared/DataTable";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  ratingsApi,
  type RatingRow,
  type RestaurantRatingSummary,
} from "../features/ratings/api/ratingsApi";
import { formatDate } from "../lib/utils";

const StarDisplay: React.FC<{ value: number }> = ({ value }) => (
  <div className="inline-flex items-center gap-0.5" dir="ltr" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        className={`w-3.5 h-3.5 ${
          n <= value ? "fill-amber-400 text-amber-400" : "fill-muted/40 text-muted-foreground/30"
        }`}
      />
    ))}
    <span className="ms-1.5 font-mono font-bold text-xs text-foreground">{value}/5</span>
  </div>
);

interface SummaryRow extends RestaurantRatingSummary {
  fiveStarCount: number;
  lowCount: number;
}

export const RatingsPage: React.FC = () => {
  const [ratings, setRatings] = useState<RatingRow[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<RestaurantRatingSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [activeTab, setActiveTab] = useState<"records" | "summary">("records");

  const [restaurantFilter, setRestaurantFilter] = useState("all");
  const [starsFilter, setStarsFilter] = useState("all");
  const [reviewView, setReviewView] = useState<RatingRow | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const [ratingsRes, summaryRes] = await Promise.all([
        ratingsApi.getRatings(),
        ratingsApi.getRestaurantRatingSummary(),
      ]);
      setRatings(ratingsRes.rows);
      setTotal(ratingsRes.total);
      setSummary(summaryRes);
    } catch (err) {
      console.warn("Failed to load ratings:", err);
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const avg =
      ratings.length > 0 ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length : null;
    return {
      avg: avg != null ? avg.toFixed(1) : "—",
      highCount: ratings.filter((r) => r.rating >= 4).length,
      lowCount: ratings.filter((r) => r.rating <= 2).length,
    };
  }, [ratings]);

  const restaurantOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of ratings) {
      map.set(r.restaurant_id, r.restaurant?.restaurant_name || "مطعم غير معروف");
    }
    return Array.from(map.entries());
  }, [ratings]);

  const filteredRatings = useMemo(
    () =>
      ratings.filter((r) => {
        if (restaurantFilter !== "all" && r.restaurant_id !== restaurantFilter) return false;
        if (starsFilter !== "all" && r.rating !== Number(starsFilter)) return false;
        return true;
      }),
    [ratings, restaurantFilter, starsFilter]
  );

  const summaryRows: SummaryRow[] = useMemo(
    () =>
      summary.map((s) => {
        const own = ratings.filter((r) => r.restaurant_id === s.id);
        return {
          ...s,
          fiveStarCount: own.filter((r) => r.rating === 5).length,
          lowCount: own.filter((r) => r.rating <= 2).length,
        };
      }),
    [summary, ratings]
  );

  const recordColumns: ColumnDef<RatingRow>[] = [
    {
      id: "order",
      header: "رقم الطلب",
      cell: ({ row }) => (
        <span className="font-mono text-[11px] bg-muted px-1.5 py-0.5 rounded">
          {row.original.order?.order_number != null ? `#${row.original.order.order_number}` : "—"}
        </span>
      ),
    },
    {
      id: "customer",
      header: "الزبون",
      cell: ({ row }) => {
        const c = row.original.customer;
        return (
          <div>
            <p className="font-semibold text-foreground text-xs">
              {c?.full_name || "زبون غير معروف"}
            </p>
            {c?.phone && (
              <p className="text-[11px] text-muted-foreground font-mono mt-0.5" dir="ltr">
                {c.phone}
              </p>
            )}
          </div>
        );
      },
    },
    {
      id: "restaurant",
      header: "المطعم",
      cell: ({ row }) => (
        <span className="font-semibold text-foreground text-xs">
          {row.original.restaurant?.restaurant_name || "مطعم غير معروف"}
        </span>
      ),
    },
    {
      accessorKey: "rating",
      header: "النجوم",
      cell: ({ row }) => <StarDisplay value={row.original.rating} />,
    },
    {
      id: "review",
      header: "التعليق",
      cell: ({ row }) => {
        const review = row.original.review?.trim();
        if (!review) return <span className="text-muted-foreground">—</span>;
        return (
          <div className="max-w-[260px] space-y-0.5">
            <p className="text-xs text-foreground line-clamp-2 break-words">{review}</p>
            {review.length > 80 && (
              <button
                type="button"
                onClick={() => setReviewView(row.original)}
                className="text-[11px] text-primary hover:underline"
              >
                عرض الكل
              </button>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "created_at",
      header: "التاريخ",
      cell: ({ row }) => (
        <span className="text-muted-foreground font-mono text-[11px] whitespace-nowrap">
          {formatDate(row.original.created_at)}
        </span>
      ),
    },
  ];

  const summaryColumns: ColumnDef<SummaryRow>[] = [
    {
      accessorKey: "restaurant_name",
      header: "المطعم",
      cell: ({ row }) => (
        <span className="font-semibold text-foreground text-xs">{row.original.restaurant_name}</span>
      ),
    },
    {
      id: "rating",
      header: "التقييم",
      cell: ({ row }) =>
        row.original.rating != null && row.original.total_reviews ? (
          <span className="inline-flex items-center gap-1 font-mono font-bold text-xs">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            {row.original.rating.toFixed(1)}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "total_reviews",
      header: "عدد التقييمات",
      cell: ({ row }) => (
        <span className="font-mono text-xs">{row.original.total_reviews ?? 0}</span>
      ),
    },
    {
      accessorKey: "fiveStarCount",
      header: "5 نجوم",
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.fiveStarCount}</span>,
    },
    {
      accessorKey: "lowCount",
      header: "≤ 2 نجمة",
      cell: ({ row }) => (
        <span
          className={`font-mono text-xs ${row.original.lowCount > 0 ? "text-rose-600 font-bold" : ""}`}
        >
          {row.original.lowCount}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="التقييمات"
        subtitle="تقييمات الزبائن الحقيقية للمطاعم (للقراءة فقط)."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={isLoading}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>
        }
      />

      <div className="p-3 rounded-lg border bg-muted/30 text-xs text-muted-foreground flex items-start gap-2">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p>تقييم الكباتن غير متوفر بعد</p>
          {total > 500 && <p>تُعرض آخر 500 تقييم من {total}</p>}
        </div>
      </div>

      {hasError ? (
        <Card className="p-8 flex flex-col items-center gap-3 text-xs text-muted-foreground">
          <span>تعذّر تحميل التقييمات</span>
          <Button variant="outline" size="sm" onClick={loadData} className="gap-1.5 text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </Button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="إجمالي التقييمات"
              value={total}
              icon={Award}
            />
            <MetricCard
              title="متوسط النجوم"
              value={stats.avg === "—" ? "—" : `${stats.avg} / 5`}
              icon={Store}
            />
          </div>

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "records" | "summary")}>
            <TabsList className="bg-muted/60 border border-border">
              <TabsTrigger value="records" className="text-xs gap-1.5 cursor-pointer">
                <Star className="w-3.5 h-3.5" />
                <span>سجل التقييمات ({ratings.length})</span>
              </TabsTrigger>
              <TabsTrigger value="summary" className="text-xs gap-1.5 cursor-pointer">
                <Award className="w-3.5 h-3.5" />
                <span>ملخص المطاعم</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="records" className="space-y-4 mt-4">
              <div className="flex flex-wrap items-center gap-2">
                <Select value={restaurantFilter} onValueChange={setRestaurantFilter}>
                  <SelectTrigger className="h-8 text-xs w-[200px]">
                    <SelectValue placeholder="المطعم" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">كل المطاعم</SelectItem>
                    {restaurantOptions.map(([id, name]) => (
                      <SelectItem key={id} value={id}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={starsFilter} onValueChange={setStarsFilter}>
                  <SelectTrigger className="h-8 text-xs w-[140px]">
                    <SelectValue placeholder="النجوم" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">كل النجوم</SelectItem>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n} {n === 1 ? "نجمة" : "نجوم"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <DataTable
                columns={recordColumns}
                data={filteredRatings}
                isLoading={isLoading}
                enableGlobalFilter={false}
                emptyTitle="لا توجد تقييمات بعد"
              />
            </TabsContent>

            <TabsContent value="summary" className="mt-4">
              <DataTable
                columns={summaryColumns}
                data={summaryRows}
                isLoading={isLoading}
                enableGlobalFilter={false}
                emptyTitle="لا توجد مطاعم"
              />
            </TabsContent>
          </Tabs>
        </>
      )}

      <Dialog open={Boolean(reviewView)} onOpenChange={(open) => !open && setReviewView(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">تعليق الزبون</DialogTitle>
            <DialogDescription className="text-xs">
              {reviewView?.customer?.full_name || "زبون غير معروف"} —{" "}
              {reviewView?.restaurant?.restaurant_name || "مطعم غير معروف"}
            </DialogDescription>
          </DialogHeader>
          {reviewView && (
            <div className="space-y-3 text-xs">
              <StarDisplay value={reviewView.rating} />
              <p className="text-foreground leading-relaxed whitespace-pre-wrap break-words">
                {reviewView.review}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
