import React, { useState, useMemo } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Star, Store, Bike, RefreshCw, Award } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { SearchInput } from "../components/shared/SearchInput";
import { useDebouncedValue } from "../lib/useDebouncedValue";
import { ErrorState } from "../components/shared/EmptyState";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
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
  type RatingTypeFilter,
  type RestaurantRatingSummary,
} from "../features/ratings/api/ratingsApi";
import { driversApi } from "../features/drivers/api/driversApi";
import { restaurantsSupabaseApi } from "../features/restaurants/api/restaurantsSupabaseApi";
import {
  DateRangeFilter,
  EntityPicker,
  LOG_PAGE_SIZE,
  LogPager,
  isDateOnly,
  toIsoRange,
} from "../features/audit/components/LogFilters";
import { formatDate } from "../lib/utils";

const StarDisplay: React.FC<{ value: number }> = ({ value }) => (
  <div className="inline-flex items-center gap-0.5" dir="ltr" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        className={`w-3.5 h-3.5 ${
          n <= value ? "fill-warning text-warning-strong" : "fill-muted/40 text-muted-foreground/30"
        }`}
      />
    ))}
    <span className="ms-1.5 font-mono font-bold text-xs text-foreground">{value}/5</span>
  </div>
);

const TYPE_OPTIONS: { id: RatingTypeFilter; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "restaurant", label: "المطاعم" },
  { id: "driver", label: "الكباتن" },
];

export const RatingsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  const from = isDateOnly(fromParam) ? fromParam : "";
  const to = isDateOnly(toParam) ? toParam : "";
  const typeParam = searchParams.get("type");
  const type: RatingTypeFilter =
    typeParam === "restaurant" || typeParam === "driver" ? typeParam : "all";
  const target = type === "all" ? "" : searchParams.get("target") ?? "";

  const ratingParam = searchParams.get("rating");
  const rating = ratingParam && /^[1-5]$/.test(ratingParam) ? ratingParam : "";

  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  const [activeTab, setActiveTab] = useState<"records" | "summary">("records");
  const [reviewView, setReviewView] = useState<RatingRow | null>(null);

  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else if (v !== undefined) next.delete(k);
    }
    setPage(0);
    setSearchParams(next, { replace: true });
  };

  const ratingsQuery = useQuery({
    queryKey: ["ratings", "list", type, target, rating, search, from, to, page],
    queryFn: () =>
      ratingsApi.listRatings({
        type,
        target,
        rating,
        search,
        ...toIsoRange(from, to),
        page,
        pageSize: LOG_PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  });

  const summaryQuery = useQuery({
    queryKey: ["ratings", "restaurant-summary"],
    queryFn: () => ratingsApi.getRestaurantRatingSummary(),
    staleTime: 60_000,
  });

  const restaurantsQuery = useQuery({
    queryKey: ["ratings", "restaurant-options"],
    queryFn: async () => {
      const { data, error } = await restaurantsSupabaseApi.getRestaurants();
      if (error) throw error;
      return data;
    },
    enabled: type === "restaurant",
    staleTime: 60_000,
  });

  const driversQuery = useQuery({
    queryKey: ["ratings", "driver-options"],
    queryFn: () => driversApi.getDrivers(),
    enabled: type === "driver",
    staleTime: 60_000,
  });

  const targetOptions = useMemo(() => {
    if (type === "restaurant") {
      return (restaurantsQuery.data ?? []).map((r) => ({ id: r.id, name: r.restaurantName }));
    }
    if (type === "driver") {
      return (driversQuery.data ?? []).map((d) => ({ id: d.id, name: d.fullName }));
    }
    return [];
  }, [type, restaurantsQuery.data, driversQuery.data]);

  const { data, isLoading, isError, error, refetch, isFetching } = ratingsQuery;
  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;

  const recordColumns: ColumnDef<RatingRow>[] = [
    {
      id: "kind",
      header: "النوع",
      enableSorting: false,
      cell: ({ row }) =>
        row.original.kind === "driver" ? (
          <Badge variant="secondary" className="gap-1">
            <Bike className="w-3 h-3" />
            كابتن
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1">
            <Store className="w-3 h-3" />
            مطعم
          </Badge>
        ),
    },
    {
      id: "target",
      header: "الجهة",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-semibold text-foreground text-xs">
          {row.original.target_name ||
            (row.original.kind === "driver" ? "كابتن غير معروف" : "مطعم غير معروف")}
        </span>
      ),
    },
    {
      id: "rating",
      header: "النجوم",
      enableSorting: false,
      cell: ({ row }) => <StarDisplay value={row.original.rating} />,
    },
    {
      id: "review",
      header: "التعليق",
      enableSorting: false,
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
                className="text-xs text-primary hover:underline"
              >
                عرض الكل
              </button>
            )}
          </div>
        );
      },
    },
    {
      id: "customer",
      header: "الزبون",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-xs text-foreground">{row.original.customer_name || "—"}</span>
      ),
    },
    {
      id: "order",
      header: "رقم الطلب",
      enableSorting: false,
      cell: ({ row }) =>
        row.original.order_number ? (
          <Link
            to={`/logs/order?order=${encodeURIComponent(row.original.order_number)}`}
            className="font-mono text-xs text-primary hover:underline"
            dir="ltr"
          >
            #{row.original.order_number}
          </Link>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "created_at",
      header: "التاريخ",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-muted-foreground font-mono text-xs whitespace-nowrap">
          {formatDate(row.original.created_at)}
        </span>
      ),
    },
  ];

  const summaryColumns: ColumnDef<RestaurantRatingSummary>[] = [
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
            <Star className="w-3.5 h-3.5 fill-warning text-warning-strong" />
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
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="التقييمات"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void refetch();
              void summaryQuery.refetch();
            }}
            disabled={isFetching}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>
        }
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "records" | "summary")}>
        <TabsList className="bg-muted/60 border border-border">
          <TabsTrigger value="records" className="text-xs gap-1.5 cursor-pointer">
            <Star className="w-3.5 h-3.5" />
            <span>سجل التقييمات</span>
          </TabsTrigger>
          <TabsTrigger value="summary" className="text-xs gap-1.5 cursor-pointer">
            <Award className="w-3.5 h-3.5" />
            <span>ملخص المطاعم</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="records" className="space-y-4 mt-4">
          <SearchInput
            value={searchInput}
            onChange={(v) => {
              setSearchInput(v);
              setPage(0);
            }}
            placeholder="بحث بالزبون أو الجهة أو رقم الطلب أو التعليق..."
            className="sm:w-96"
          />
          <div className="flex flex-wrap items-end gap-3">
            <DateRangeFilter from={from} to={to} onChange={update} />
            <div className="space-y-1">
              <Label className="text-xs">النوع</Label>
              <Select
                value={type}
                onValueChange={(v) => update({ type: v === "all" ? "" : v, target: "" })}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPE_OPTIONS.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">النجوم</Label>
              <Select
                value={rating || "all"}
                onValueChange={(v) => update({ rating: v === "all" ? "" : v })}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">الكل</SelectItem>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} {n === 1 ? "نجمة" : "نجوم"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {type !== "all" && (
              <EntityPicker
                key={type}
                label={type === "driver" ? "الكابتن" : "المطعم"}
                allLabel={type === "driver" ? "كل الكباتن" : "كل المطاعم"}
                searchPlaceholder={type === "driver" ? "بحث عن كابتن" : "بحث عن مطعم"}
                value={target}
                options={targetOptions}
                onChange={(id) => update({ target: id || "" })}
              />
            )}
          </div>

          {isError ? (
            <ErrorState
              title="تعذّر تحميل التقييمات"
              description={error instanceof Error ? error.message : undefined}
              retryLabel="إعادة المحاولة"
              onRetry={() => refetch()}
            />
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{total} تقييم</p>

              <DataTable
                columns={recordColumns}
                data={rows}
                isLoading={isLoading}
                enableGlobalFilter={false}
                hidePagination
                initialPageSize={LOG_PAGE_SIZE}
                emptyTitle="لا توجد تقييمات"
                emptyDescription="لا نتائج مطابقة للفلاتر الحالية."
              />
              <LogPager total={total} page={page} isFetching={isFetching} onPage={setPage} />
            </>
          )}
        </TabsContent>

        <TabsContent value="summary" className="mt-4">
          {summaryQuery.isError ? (
            <ErrorState
              title="تعذّر تحميل ملخص المطاعم"
              retryLabel="إعادة المحاولة"
              onRetry={() => summaryQuery.refetch()}
            />
          ) : (
            <DataTable
              columns={summaryColumns}
              data={summaryQuery.data ?? []}
              isLoading={summaryQuery.isLoading}
              searchPlaceholder="بحث باسم المطعم..."
              emptyTitle="لا توجد مطاعم"
            />
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(reviewView)} onOpenChange={(open) => !open && setReviewView(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">تعليق الزبون</DialogTitle>
            <DialogDescription className="text-xs">
              {reviewView?.customer_name || "زبون غير معروف"} —{" "}
              {reviewView?.target_name || "مطعم غير معروف"}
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
