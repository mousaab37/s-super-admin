import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Label } from "../../../components/ui/label";
import { ShieldCheck, ShieldAlert, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useMockStore } from "../../../services/mock/mockStore";
import { useAuthStore } from "../../../store/authStore";
import type { UserProfile } from "../../../types";
import { isSuperAdmin as checkSuperAdmin } from "../../../lib/roles";

interface ReviewAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  userToReview: UserProfile | null;
  mode: "approve" | "reject";
}

export const ReviewAccountModal: React.FC<ReviewAccountModalProps> = ({
  isOpen,
  onClose,
  userToReview,
  mode,
}) => {
  const { reviewAccount } = useMockStore();
  const { user: currentAdmin } = useAuthStore();
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Role Permissions Gate: Support role cannot approve or reject accounts
  const isSuperAdmin =
    checkSuperAdmin(currentAdmin);

  const isApprove = mode === "approve";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isSuperAdmin) {
      toast.error(
        "صلاحية غير كافية: مراجعة الحسابات والاعتماد مقتصرة على مسؤول النظام (Admin) حصراً."
      );
      return;
    }

    if (!userToReview) return;

    if (!reason.trim() || reason.trim().length < 5) {
      toast.error("يرجى إدخال سبب رسمي كافٍ ومبرر للمراجعة (5 أحرف على الأقل).");
      return;
    }

    setIsSubmitting(true);
    reviewAccount(
      userToReview.id,
      isApprove,
      reason.trim(),
      currentAdmin?.fullName || "مسؤول النظام"
    );
    setIsSubmitting(false);

    toast.success(
      isApprove
        ? `تم اعتماد وتفعيل حساب ${userToReview.fullName} بنجاح.`
        : `تم رفض طلب تسجيل ${userToReview.fullName} وتوثيق السبب في السجل الرقابي.`
    );

    setReason("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div
              className={`p-2 rounded-lg ${
                isApprove
                  ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                  : "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
              }`}
            >
              {isApprove ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <XCircle className="w-5 h-5" />
              )}
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                {isApprove ? "الموافقة على طلب التسجيل وتفعيل الحساب" : "رفض طلب التسجيل"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {userToReview?.fullName} ({userToReview?.role === "vendor" ? "صاحب مطعم" : "كابتن توصيل"})
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {!isSuperAdmin ? (
          <div className="p-4 rounded-lg border border-rose-200 bg-rose-50/50 dark:border-rose-900/40 dark:bg-rose-950/20 text-xs text-rose-700 dark:text-rose-300 space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>إجراء مقيد بالصلاحيات</span>
            </div>
            <p>
              حسابك الحالي برتبة دعم فني (Support) ولا يملك صلاحية قبول أو رفض طلبات انضمام المطاعم والكباتن. هذه العملية تتطلب رتبة مشرف (Admin).
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
            <div className="p-3 rounded-lg border bg-muted/30 space-y-1">
              <div className="flex justify-between text-muted-foreground">
                <span>اسم المتقدم:</span>
                <span className="font-semibold text-foreground">{userToReview?.fullName}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>الكيان / المركبة:</span>
                <span className="font-semibold text-foreground">{userToReview?.entityName || "—"}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>رقم الهاتف:</span>
                <span className="font-mono text-foreground" dir="ltr">{userToReview?.phone}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>المدينة:</span>
                <span>{userToReview?.city || "دير الزور"}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                {isApprove
                  ? "سبب الموافقة والتفعيل (إلزامي للرقابة) *"
                  : "سبب رفض الطلب (إلزامي وموثق رسمياً) *"}
              </Label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  isApprove
                    ? "مثال: تم التحقق من أوراق السجل التجاري، مطابقة الرخصة والبطاقة الشخصية بنجاح..."
                    : "مثال: رخصة القيادة منتهية الصلاحية / عدم توفر هاتف صالح للتواصل..."
                }
                rows={3}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                required
              />
              <p className="text-[11px] text-muted-foreground">
                يتم تسجيل هذا القرار مع اسم المشرف في جدول <code className="font-mono">audit_logs</code>.
              </p>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                إلغاء
              </Button>
              <Button
                type="submit"
                size="sm"
                variant={isApprove ? "default" : "destructive"}
                disabled={isSubmitting}
              >
                {isApprove ? "تأكيد القبول والتفعيل" : "تأكيد رفض الطلب"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
