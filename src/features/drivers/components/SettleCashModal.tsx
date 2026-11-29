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
import { Coins, ShieldAlert, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useMockStore } from "../../../services/mock/mockStore";
import { useAuthStore } from "../../../store/authStore";
import { formatCurrency } from "../../../lib/utils";
import type { DriverWithStats } from "../../../types";
import { isSuperAdmin as checkSuperAdmin } from "../../../lib/roles";

interface SettleCashModalProps {
  isOpen: boolean;
  onClose: () => void;
  driver: DriverWithStats | null;
}

export const SettleCashModal: React.FC<SettleCashModalProps> = ({
  isOpen,
  onClose,
  driver,
}) => {
  const { settleDriverCash } = useMockStore();
  const { user: currentAdmin } = useAuthStore();
  const [amount, setAmount] = useState<number>(driver?.cashInHand || 0);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSuperAdmin =
    checkSuperAdmin(currentAdmin);

  React.useEffect(() => {
    if (driver) {
      setAmount(driver.cashInHand);
      setNotes("");
    }
  }, [driver]);

  if (!driver) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isSuperAdmin) {
      toast.error(
        "صلاحية غير كافية: تسوية واستلام العهدة النقدية مقتصرة على مسؤول النظام (Admin)."
      );
      return;
    }

    if (amount <= 0 || amount > driver.cashInHand) {
      toast.error(
        `المبلغ المدخل يجب أن يكون بين 1 ل.س وإجمالي العهدة (${formatCurrency(driver.cashInHand)}).`
      );
      return;
    }

    setIsSubmitting(true);
    settleDriverCash(
      driver.id,
      Number(amount),
      notes.trim() || `استلام وتوريد نقدي من الكابتن ${driver.fullName}`,
      currentAdmin?.fullName || "مسؤول النظام"
    );
    setIsSubmitting(false);

    toast.success(
      `تم استلام وتسوية مبلغ ${formatCurrency(amount)} من الكابتن ${driver.fullName} بنجاح.`
    );
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                تسوية وتوريد العهدة النقدية للكابتن
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {driver.fullName} · {driver.vehicleType}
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
              تسوية العهدة النقدية وتصفير حسابات الكباتن مقتصر على مسؤول النظام (Admin).
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
            <div className="p-3 rounded-lg border bg-muted/30 space-y-1.5">
              <div className="flex justify-between text-muted-foreground">
                <span>العهدة النقدية الحالية باليد:</span>
                <span className="font-mono font-bold text-base text-foreground">
                  {formatCurrency(driver.cashInHand)}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>سقف العهدة الأقصى المسموح:</span>
                <span className="font-mono">{formatCurrency(driver.maxCashLimit)}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <Label className="text-xs">المبلغ المراد توريده وتسويته (ل.س) *</Label>
                <button
                  type="button"
                  onClick={() => setAmount(driver.cashInHand)}
                  className="text-[11px] text-primary hover:underline"
                >
                  توريد كامل المبلغ ({formatCurrency(driver.cashInHand)})
                </button>
              </div>
              <Input
                type="number"
                step="0.5"
                min="1"
                max={driver.cashInHand}
                value={amount}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                className="font-mono text-sm"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">ملاحظات التوريد أو رقم الإيصال</Label>
              <Input
                placeholder="مثال: توريد نقدي بمقر فرع دير الزور - إيصال رقم 8821"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                يتم إدراج الحركة تلقائياً في جدول دفتر أستاذ الكباتن <code className="font-mono">driver_cash_ledger</code> وسجل الرقابة.
              </p>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting || amount <= 0}>
                تأكيد الاستلام والتسوية
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
