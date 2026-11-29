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
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Percent, ShieldAlert, History } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "../../../store/authStore";
import { supabase } from "../../../lib/supabase/client";
import type { Restaurant } from "../../../types";
import { isSuperAdmin as checkSuperAdmin } from "../../../lib/roles";

interface CommissionRateModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurant: Restaurant | null;
}

export const CommissionRateModal: React.FC<CommissionRateModalProps> = ({
  isOpen,
  onClose,
  restaurant,
}) => {
  const { user } = useAuthStore();

  const [rate, setRate] = useState<number>(restaurant?.commissionRate || 15);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync rate when restaurant changes
  React.useEffect(() => {
    if (restaurant) {
      setRate(restaurant.commissionRate);
      setReason("");
    }
  }, [restaurant, isOpen]);

  // Strict Role Permissions Gate: Support role cannot edit commission rates
  const isSuperAdmin = checkSuperAdmin(user);

  const commissionErrorMessage = (error: any): string => {
    const message = String(error?.message ?? "");
    if (message.includes("FORBIDDEN")) return "تعديل العمولة للمشرف العام فقط";
    if (message.includes("INVALID_RATE")) return "نسبة العمولة بين 0% و 50%";
    if (message.includes("RESTAURANT_NOT_FOUND")) return "المطعم غير موجود";
    return "تعذّر تعديل العمولة";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isSuperAdmin) {
      toast.error("تعديل العمولة للمشرف العام فقط");
      return;
    }

    if (!restaurant) return;

    if (rate < 0 || rate > 50) {
      toast.error("نسبة العمولة بين 0% و 50%");
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.rpc("admin_update_commission", {
        p_restaurant_id: restaurant.id,
        p_rate: Number(rate),
        p_reason: reason.trim() || null,
      });

      if (error) {
        toast.error(commissionErrorMessage(error));
        return;
      }

      toast.success(
        `تم تحديث نسبة عمولة "${restaurant.restaurantName}" إلى ${rate}% بنجاح.`
      );
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                تعديل نسبة عمولة المطعم
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {restaurant?.restaurantName}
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
              حسابك الحالي برتبة دعم فني (Support) ولا يملك صلاحية تعديل الشروط المالية أو نسب العمولات المفروضة على المطاعم. يرجى مراجعة الإدارة العليا (Admin).
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
            <div className="space-y-1.5">
              <Label className="text-xs">النسبة المئوية الجديدة (%) *</Label>
              <div className="relative">
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  max="50"
                  value={rate}
                  onChange={(e) => setRate(parseFloat(e.target.value) || 0)}
                  className="font-mono text-sm ps-9"
                  required
                />
                <Percent className="w-4 h-4 text-muted-foreground absolute start-3 top-2.5" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">سبب التعديل (اختياري)</Label>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="مثال: اتفاق جديد مع المطعم"
                className="text-xs"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting}>
                {isSubmitting ? "جارٍ الحفظ..." : "تأكيد واعتماد النسبة"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
