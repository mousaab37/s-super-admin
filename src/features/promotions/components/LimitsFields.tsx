import React from "react";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";

export interface LimitsValue {
  totalLimit: string;
  /** يظهر فقط للكوبونات (undefined = الحقل مخفي) */
  perCustomerLimit?: string;
  budgetAmount: string;
}

interface LimitsFieldsProps {
  value: LimitsValue;
  onChange: (value: LimitsValue) => void;
}

/** سقف الاستخدام والميزانية: مشترك بين الكوبونات وعروض الأصناف وعروض المنصة */
export const LimitsFields: React.FC<LimitsFieldsProps> = ({ value, onChange }) => {
  const patch = (partial: Partial<LimitsValue>) => onChange({ ...value, ...partial });
  const hasPerCustomer = value.perCustomerLimit !== undefined;

  return (
    <div className="p-3.5 bg-muted/20 rounded-lg border border-border/60 space-y-3">
      <span className="text-xs font-bold text-foreground block">سقف الاستخدام والميزانية</span>
      <div className={`grid grid-cols-1 gap-3 ${hasPerCustomer ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <div className="space-y-1.5">
          <Label htmlFor="limits-total" className="text-xs">
            إجمالي مرات الاستخدام
          </Label>
          <Input
            id="limits-total"
            type="number"
            min="1"
            placeholder="بدون حد"
            value={value.totalLimit}
            onChange={(e) => patch({ totalLimit: e.target.value })}
            className="font-mono text-xs"
          />
        </div>
        {hasPerCustomer && (
          <div className="space-y-1.5">
            <Label htmlFor="limits-per-customer" className="text-xs">
              مرات الاستخدام لكل عميل
            </Label>
            <Input
              id="limits-per-customer"
              type="number"
              min="1"
              placeholder="غير مقيد"
              value={value.perCustomerLimit}
              onChange={(e) => patch({ perCustomerLimit: e.target.value })}
              className="font-mono text-xs"
            />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="limits-budget" className="text-xs">
            الميزانية الإجمالية (ل.س)
          </Label>
          <Input
            id="limits-budget"
            type="number"
            min="1000"
            placeholder="سقف الصرف بالليرة"
            value={value.budgetAmount}
            onChange={(e) => patch({ budgetAmount: e.target.value })}
            className="font-mono text-xs"
          />
        </div>
      </div>
    </div>
  );
};

/** حقول الحدود إلى قيم الإرسال: الفارغ ← null. perCustomerLimit فقط إن كان الحقل ظاهراً (الكوبونات). */
export function limitsToPayload(value: LimitsValue): {
  totalRedemptionLimit: number | null;
  budgetAmount: number | null;
  perCustomerLimit?: number | null;
} {
  return {
    totalRedemptionLimit: value.totalLimit ? Number(value.totalLimit) : null,
    budgetAmount: value.budgetAmount ? Number(value.budgetAmount) : null,
    ...(value.perCustomerLimit !== undefined
      ? { perCustomerLimit: value.perCustomerLimit ? Number(value.perCustomerLimit) : null }
      : {}),
  };
}
