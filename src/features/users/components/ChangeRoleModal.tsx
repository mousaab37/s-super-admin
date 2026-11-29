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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { ShieldAlert, UserCog } from "lucide-react";
import { toast } from "sonner";
import { useMockStore } from "../../../services/mock/mockStore";
import { useAuthStore } from "../../../store/authStore";
import type { UserProfile } from "../../../types";
import { isSuperAdmin as checkSuperAdmin } from "../../../lib/roles";

interface ChangeRoleModalProps {
  isOpen: boolean;
  onClose: () => void;
  userToChange: UserProfile | null;
}

export const ChangeRoleModal: React.FC<ChangeRoleModalProps> = ({
  isOpen,
  onClose,
  userToChange,
}) => {
  const { changeUserRole } = useMockStore();
  const { user: currentAdmin } = useAuthStore();
  const [newRole, setNewRole] = useState<"admin" | "support">("support");
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Role permissions gate: Support role cannot change user roles
  const isSuperAdmin =
    checkSuperAdmin(currentAdmin);

  React.useEffect(() => {
    if (userToChange) {
      setNewRole(userToChange.role === "admin" ? "admin" : "support");
      setReason("");
    }
  }, [userToChange]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isSuperAdmin) {
      toast.error(
        "صلاحية غير كافية: تغيير رتب وصلاحيات المستخدمين مقتصر على مسؤول النظام (Admin)."
      );
      return;
    }

    if (!userToChange) return;

    if (!reason.trim() || reason.trim().length < 5) {
      toast.error("يرجى إدخال سبب رسمي ومبرر كافٍ لتغيير رتبة المستخدم (5 أحرف على الأقل).");
      return;
    }

    setIsSubmitting(true);
    changeUserRole(
      userToChange.id,
      newRole,
      reason.trim(),
      currentAdmin?.fullName || "مسؤول النظام"
    );
    setIsSubmitting(false);

    toast.success(
      `تم تغيير رتبة ${userToChange.fullName} إلى "${newRole}" وتوثيق القرار رقابياً.`
    );
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                تغيير رتبة وصلاحيات المستخدم
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {userToChange?.fullName} ({userToChange?.email})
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
              لا تملك صلاحية تعديل رتب المستخدمين أو منح صلاحيات إدارية. هذه العملية تتطلب رتبة مسؤول النظام (Admin).
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
            <div className="space-y-1.5">
              <Label className="text-xs">الرتبة الجديدة *</Label>
              <Select
                value={newRole}
                onValueChange={(val) =>
                  setNewRole(val as "admin" | "support")
                }
              >
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="اختر الرتبة" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="support" className="text-xs">
                    فريق الدعم (Support) - مساعدة ومتابعة تذاكر وطلبات
                  </SelectItem>
                  <SelectItem value="admin" className="text-xs">
                    مدير النظام (Admin) - صلاحيات إشرافية كاملة
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                السبب الإداري لتغيير الرتبة (إلزامي للرقابة) *
              </Label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="مثال: ترقية المستخدم بناء على قرار الإدارة / تعيينه موظف دعم جديد..."
                rows={3}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                required
              />
              <p className="text-[11px] text-muted-foreground">
                سيتم تدوين التغيير وهوية المشرف في جدول <code className="font-mono">audit_logs</code>.
              </p>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting}>
                تأكيد تغيير الرتبة
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
