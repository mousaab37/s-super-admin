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
import { ShieldAlert, UserX, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { useMockStore } from "../../../services/mock/mockStore";
import { useAuthStore } from "../../../store/authStore";
import type { UserProfile } from "../../../types";
import { isSuperAdmin as checkSuperAdmin } from "../../../lib/roles";

interface ToggleUserStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  userToToggle: UserProfile | null;
}

export const ToggleUserStatusModal: React.FC<ToggleUserStatusModalProps> = ({
  isOpen,
  onClose,
  userToToggle,
}) => {
  const { toggleUserActive } = useMockStore();
  const { user: currentAdmin } = useAuthStore();
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Strict Role permissions gate
  const isSuperAdmin =
    checkSuperAdmin(currentAdmin);

  const nextActive = userToToggle ? !userToToggle.isActive : false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isSuperAdmin) {
      toast.error(
        "صلاحية غير كافية: إيقاف أو تنشيط حسابات المستخدمين مقتصر على مسؤول النظام (Admin)."
      );
      return;
    }

    if (!userToToggle) return;

    if (!reason.trim() || reason.trim().length < 5) {
      toast.error("يرجى إدخال سبب رسمي كافٍ وموضح (5 أحرف على الأقل).");
      return;
    }

    setIsSubmitting(true);
    toggleUserActive(
      userToToggle.id,
      reason.trim(),
      currentAdmin?.fullName || "مسؤول النظام"
    );
    setIsSubmitting(false);

    toast.success(
      nextActive
        ? `تم إعادة تنشيط حساب ${userToToggle.fullName} بنجاح.`
        : `تم تجميد وإيقاف حساب ${userToToggle.fullName} وتوثيق السبب في سجل الرقابة.`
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
                nextActive
                  ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                  : "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
              }`}
            >
              {nextActive ? (
                <UserCheck className="w-5 h-5" />
              ) : (
                <UserX className="w-5 h-5" />
              )}
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                {nextActive ? "تنشيط حساب المستخدم" : "تجميد وإيقاف حساب المستخدم"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {userToToggle?.fullName} ({userToToggle?.email})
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
              لا تملك صلاحية تغيير حالة نشاط المستخدمين. تجميد الحسابات مقتصر على مسؤول النظام (Admin).
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
            <div className="p-3 rounded-lg border bg-muted/30 space-y-1">
              <div className="flex justify-between text-muted-foreground">
                <span>الحالة الحالية:</span>
                <span className="font-semibold text-foreground">
                  {userToToggle?.isActive ? "نشط" : "مجمد وموقوف"}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>الحالة بعد الإجراء:</span>
                <span className={`font-semibold ${nextActive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  {nextActive ? "نشط ومفعل" : "معطل وموقوف"}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                سبب {nextActive ? "التنشيط" : "التجميد والإيقاف"} (إلزامي للرقابة) *
              </Label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  nextActive
                    ? "مثال: انتهاء فترة العقوبة وحل الشكوى المسجلة..."
                    : "مثال: انتهاك شروط الخدمة وتكرار إلغاء الطلبات بدون مبرر..."
                }
                rows={3}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                required
              />
              <p className="text-[11px] text-muted-foreground">
                يتم حفظ هذا الإجراء مع اسم المشرف في جدول <code className="font-mono">audit_logs</code>.
              </p>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                إلغاء
              </Button>
              <Button
                type="submit"
                size="sm"
                variant={nextActive ? "default" : "destructive"}
                disabled={isSubmitting}
              >
                {nextActive ? "تأكيد التنشيط" : "تأكيد التجميد والإيقاف"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
