import React, { useState, useMemo } from "react";
import {
  Users,
  ShoppingBag,
  Tag,
  Star,
  Search,
  Eye,
  RefreshCw,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { MetricCard } from "../components/shared/MetricCard";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../components/ui/dialog";
import {
  CLIENT_ACTIVITIES,
  type SimpleActivityItem,
} from "../services/mock/activityData";
import { formatDate } from "../lib/utils";
import { toast } from "sonner";

export const ClientActivitiesPage: React.FC = () => {
  const [activities] = useState<SimpleActivityItem[]>(CLIENT_ACTIVITIES);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedActivity, setSelectedActivity] =
    useState<SimpleActivityItem | null>(null);

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return activities;
    const q = searchQuery.toLowerCase().trim();
    return activities.filter((item) => {
      return (
        item.entityName.toLowerCase().includes(q) ||
        item.activityText.toLowerCase().includes(q) ||
        item.entitySubtext.toLowerCase().includes(q) ||
        (item.orderNumber && item.orderNumber.toLowerCase().includes(q))
      );
    });
  }, [activities, searchQuery]);

  return (
    <div className="space-y-6">
      {/* 1. Page Header */}
      <PageHeader
        title="أنشطة وتفاعلات العملاء (Customer Activities)"
        subtitle="متابعة تفاعل الزبائن في التطبيق: طلبات الشراء، استخدام الكوبونات، إضافة العناوين والتقييمات وشحن المحفظة."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => toast.success("تم تحديث سجل تفاعلات العملاء.")}
            className="gap-1.5 text-xs shadow-2xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تحديث البيانات</span>
          </Button>
        }
      />

      {/* 2. Unified MetricCards (Identical to website style) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="إجمالي تفاعلات العملاء اليوم"
          value={activities.length}
          icon={Users}
        />
        <MetricCard
          title="طلبات شراء جديدة ناجحة"
          value="195 طلب"
          icon={ShoppingBag}
        />
        <MetricCard
          title="معدل استخدام الكوبونات"
          value="28.5%"
          icon={Tag}
        />
        <MetricCard
          title="متوسط تقييم الوجبات"
          value="4.8 من 5"
          icon={Star}
        />
      </div>

      {/* 3. Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-muted-foreground absolute start-3 top-2.5 pointer-events-none" />
          <Input
            placeholder="بحث باسم الزبون، المدينة، الهاتف، رقم الطلب، أو النشاط..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="ps-9 text-xs bg-white dark:bg-card border-border shadow-2xs focus:bg-white dark:focus:bg-card focus:border-primary"
          />
        </div>

        <span className="text-xs text-muted-foreground font-mono self-center">
          عرض {filtered.length} من أصل {activities.length} نشاط
        </span>
      </div>

      {/* 4. Table Styled Exactly Like The Rest Of The Website */}
      <Card className="border shadow-xs overflow-hidden bg-white dark:bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-muted/40 border-b text-muted-foreground">
              <tr>
                <th className="py-3 px-4 text-start font-medium">الزبون / العميل</th>
                <th className="py-3 px-4 text-start font-medium">النشاط والتفاعل المنجز</th>
                <th className="py-3 px-4 text-start font-medium">التوقيت</th>
                <th className="py-3 px-4 text-end font-medium">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-muted/20 transition-colors"
                >
                  {/* Customer Info */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                        {item.entityName.slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">
                          {item.entityName}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5" dir="ltr">
                          {item.entitySubtext}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Clean Written Activity Text */}
                  <td className="py-3.5 px-4 max-w-lg">
                    <p className="font-medium text-foreground leading-relaxed">
                      {item.orderNumber && (
                        <span className="font-mono text-[10px] bg-muted px-1.5 py-0.5 rounded text-foreground font-semibold me-2">
                          #{item.orderNumber}
                        </span>
                      )}
                      {item.activityText}
                    </p>
                    {item.notes && (
                      <p className="text-[11px] text-muted-foreground mt-1">
                        {item.notes}
                      </p>
                    )}
                  </td>

                  {/* Timestamp */}
                  <td className="py-3.5 px-4 text-muted-foreground font-mono text-[11px] whitespace-nowrap">
                    {formatDate(item.timestamp)}
                  </td>

                  {/* Action */}
                  <td className="py-3.5 px-4 text-end">
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={() => setSelectedActivity(item)}
                      title="عرض كامل التفاصيل"
                      className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/10 rounded-lg cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="py-12 text-center text-muted-foreground text-xs"
                  >
                    لا توجد أنشطة عملاء مطابقة للبحث الحالي.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Details Dialog */}
      <Dialog
        open={Boolean(selectedActivity)}
        onOpenChange={(open) => !open && setSelectedActivity(null)}
      >
        <DialogContent className="max-w-md bg-white dark:bg-card text-card-foreground p-6 rounded-2xl shadow-xl border border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              تفاصيل نشاط العميل
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {selectedActivity?.entityName} · {selectedActivity?.entitySubtext}
            </DialogDescription>
          </DialogHeader>

          {selectedActivity && (
            <div className="space-y-4 py-2 text-xs">
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-1.5">
                <span className="font-medium text-muted-foreground text-[11px]">
                  بيان النشاط
                </span>
                <p className="text-foreground font-semibold leading-relaxed">
                  {selectedActivity.activityText}
                </p>
              </div>

              {selectedActivity.notes && (
                <div className="p-3 rounded-lg border border-border text-muted-foreground">
                  <span className="font-medium text-foreground block mb-1">
                    ملاحظات:
                  </span>
                  {selectedActivity.notes}
                </div>
              )}

              {selectedActivity.metadata && (
                <div className="space-y-2 border-t border-border pt-3">
                  <span className="font-semibold text-foreground block">
                    بيانات إضافية
                  </span>
                  <div className="space-y-1.5 font-mono text-[11px]">
                    {Object.entries(selectedActivity.metadata).map(
                      ([key, val]) => (
                        <div
                          key={key}
                          className="flex items-center justify-between py-1 border-b border-border/40 last:border-0"
                        >
                          <span className="text-muted-foreground">{key}</span>
                          <span className="font-semibold text-foreground">
                            {val}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-muted-foreground font-mono text-[11px] pt-2">
                <span>توقيت التسجيل:</span>
                <span>{formatDate(selectedActivity.timestamp)}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
