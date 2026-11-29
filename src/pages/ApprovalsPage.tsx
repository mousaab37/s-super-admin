import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  FileCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Store,
  Bike,
  ShieldAlert,
  Phone,
  MapPin,
  Calendar,
  AlertTriangle,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { ReviewAccountModal } from "../features/approvals/components/ReviewAccountModal";
import { useMockStore } from "../services/mock/mockStore";
import { useAuthStore } from "../store/authStore";
import { formatDate } from "../lib/utils";
import type { UserProfile } from "../types";
import { isSuperAdmin as checkSuperAdmin } from "../lib/roles";

export const ApprovalsPage: React.FC = () => {
  const { t } = useTranslation();
  const { user: currentAdmin } = useAuthStore();
  const { users } = useMockStore();

  const [filterRole, setFilterRole] = useState<"all" | "vendor" | "driver">("all");
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [reviewMode, setReviewMode] = useState<"approve" | "reject">("approve");
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  // Role permissions gate: Support role cannot approve or reject
  const isSuperAdmin =
    checkSuperAdmin(currentAdmin);

  const pendingUsers = users.filter((u) => {
    if (u.isApproved) return false;
    if (filterRole !== "all" && u.role !== filterRole) return false;
    return true;
  });

  const handleOpenReview = (targetUser: UserProfile, mode: "approve" | "reject") => {
    if (!isSuperAdmin) {
      toast.error(
        "صلاحية غير كافية: مراجعة طلبات الانضمام والاعتماد مقتصرة على مسؤول النظام (Admin)."
      );
      return;
    }
    setSelectedUser(targetUser);
    setReviewMode(mode);
    setIsReviewModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="طلبات الانضمام والاعتماد المعلقة"
        subtitle="مراجعة وتدقيق حسابات المطاعم الشريكة والكباتن الجدد قبل السماح لهم بالعمل على منصة سومبز."
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-mono">
              {pendingUsers.length} طلبات بانتظار القرار
            </span>
          </div>
        }
      />

      {/* Role Notice if Support */}
      {!isSuperAdmin && (
        <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <p className="font-semibold">تنبيه الصلاحيات الإدارية (عرض فقط)</p>
            <p className="mt-0.5">
              حسابك الحالي برتبة دعم فني (Support)؛ يمكنك معاينة بيانات المتقدمين وفحص أوراقهم، ولكن قرارات القبول والرفض الرسمية مقتصرة على إدارة النظام (Admin).
            </p>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1 p-0.5 rounded-lg border bg-muted/40 text-xs">
          <button
            type="button"
            onClick={() => setFilterRole("all")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              filterRole === "all"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            كافة الطلبات المعلقة ({users.filter((u) => !u.isApproved).length})
          </button>
          <button
            type="button"
            onClick={() => setFilterRole("vendor")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors gap-1.5 inline-flex items-center ${
              filterRole === "vendor"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>المطاعم والشركاء ({users.filter((u) => !u.isApproved && u.role === "vendor").length})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterRole("driver")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors gap-1.5 inline-flex items-center ${
              filterRole === "driver"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Bike className="w-3.5 h-3.5" />
            <span>كباتن التوصيل ({users.filter((u) => !u.isApproved && u.role === "driver").length})</span>
          </button>
        </div>
      </div>

      {/* Requests List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pendingUsers.map((item) => (
          <Card key={item.id} className="border shadow-xs hover:border-foreground/20 transition-colors">
            <CardContent className="p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                      item.role === "vendor"
                        ? "bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-400"
                        : "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400"
                    }`}
                  >
                    {item.role === "vendor" ? (
                      <Store className="w-5 h-5" />
                    ) : (
                      <Bike className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-foreground truncate">
                      {item.fullName}
                    </h3>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {item.role === "vendor" ? "طلب انضمام شريك مطعم" : "طلب انضمام كابتن توصيل"}
                    </p>
                  </div>
                </div>

                <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 shrink-0">
                  قيد المراجعة
                </span>
              </div>

              {/* Entity / Details */}
              <div className="p-2.5 rounded-lg border bg-muted/20 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {item.role === "vendor" ? "اسم المحل / المتجر:" : "نوع المركبة:"}
                  </span>
                  <span className="font-semibold text-foreground">{item.entityName || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">المدينة / المنطقة:</span>
                  <span className="text-foreground">{item.city || "دير الزور"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">رقم الهاتف:</span>
                  <span className="font-mono text-foreground" dir="ltr">{item.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">تاريخ تقديم الطلب:</span>
                  <span className="text-muted-foreground font-mono">{formatDate(item.createdAt)}</span>
                </div>
              </div>

              {/* Review Action Buttons */}
              <div className="pt-2 border-t flex items-center justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenReview(item, "reject")}
                  className="gap-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>رفض الطلب</span>
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleOpenReview(item, "approve")}
                  className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>قبول وتفعيل الحساب</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {pendingUsers.length === 0 && (
        <div className="p-16 text-center text-muted-foreground border border-dashed rounded-lg">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
          <h4 className="font-bold text-sm text-foreground">لا توجد طلبات معلقة</h4>
          <p className="text-xs mt-1">
            كافة طلبات انضمام المطاعم والكباتن تمت مراجعتها والبت فيها بنجاح.
          </p>
        </div>
      )}

      {/* Review Account Modal */}
      <ReviewAccountModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        userToReview={selectedUser}
        mode={reviewMode}
      />
    </div>
  );
};
