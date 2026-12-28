import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Textarea } from "../../../components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { ledgerApi } from "../api/ledgerApi";
import { useAddAdjustment } from "../hooks/useLedger";
import type { LedgerAccountType } from "../types";

export interface AdjustmentDialogProps {
  open: boolean;
  onClose: () => void;
  accountType: LedgerAccountType;
  accountId: string;
  accountName: string;
  initialAmount?: number;
  initialOrderNumber?: string;
  /** تنبيه يظهر داخل النموذج */
  notice?: React.ReactNode;
}

type AdjustmentSide = "credit" | "debit";

const SIDE_LABELS_AR: Record<AdjustmentSide, string> = {
  credit: "له (يزيد رصيده)",
  debit: "عليه (ينقص رصيده)",
};

const MIN_REASON = 3;

const AdjustmentForm: React.FC<Omit<AdjustmentDialogProps, "open" | "accountName">> = ({
  onClose,
  accountType,
  accountId,
  initialAmount,
  initialOrderNumber = "",
  notice,
}) => {
  const mutation = useAddAdjustment();
  const [side, setSide] = useState<AdjustmentSide>("credit");
  const [amountText, setAmountText] = useState(initialAmount ? String(initialAmount) : "");
  const [reason, setReason] = useState("");
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const amount = Number(amountText);
  const trimmedReason = reason.trim();
  const amountValid = amountText.trim() !== "" && Number.isFinite(amount) && amount > 0;
  const reasonValid = trimmedReason.length >= MIN_REASON;
  const isValid = amountValid && reasonValid;
  const isBusy = isLookingUp || mutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || isBusy) return;
    setSubmitError(null);

    let orderId: string | undefined;
    const trimmedOrder = orderNumber.trim().toUpperCase();
    if (trimmedOrder) {
      setIsLookingUp(true);
      try {
        const found = await ledgerApi.findOrderIdByNumber(trimmedOrder);
        if (!found) {
          setSubmitError("لا يوجد طلب بهذا الرقم");
          return;
        }
        orderId = found;
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : "تعذّرت العملية، حاول مرة أخرى");
        return;
      } finally {
        setIsLookingUp(false);
      }
    }

    mutation.mutate(
      {
        accountType,
        accountId,
        // الإشارة اختيار الأدمن (له أو عليه) وليست حساباً.
        amount: side === "credit" ? amount : -amount,
        reason: trimmedReason,
        orderId,
      },
      {
        onSuccess: () => {
          toast.success("تمت إضافة القيد اليدوي");
          onClose();
        },
        onError: (err) => setSubmitError(err.message),
      }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="rounded-lg border border-border bg-warning-soft p-3 text-sm text-warning-strong">
        القيد اليدوي لا يُحذف. للتراجع أضف قيداً معاكساً
      </p>
      {notice}

      <div className="space-y-1.5">
        <Label>نوع القيد</Label>
        <Select value={side} onValueChange={(v) => setSide(v as AdjustmentSide)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(SIDE_LABELS_AR) as AdjustmentSide[]).map((key) => (
              <SelectItem key={key} value={key}>
                {SIDE_LABELS_AR[key]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="adjustment-amount">المبلغ (ل.س)</Label>
        <Input
          id="adjustment-amount"
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          dir="ltr"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          aria-invalid={amountText !== "" && !amountValid}
        />
        {amountText !== "" && !amountValid && (
          <p className="text-xs text-destructive">أدخل مبلغاً أكبر من صفر</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="adjustment-reason">السبب</Label>
        <Textarea
          id="adjustment-reason"
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          aria-invalid={reason !== "" && !reasonValid}
        />
        {reason !== "" && !reasonValid && (
          <p className="text-xs text-destructive">اكتب السبب (3 أحرف على الأقل)</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="adjustment-order">رقم الطلب (اختياري)</Label>
        <Input
          id="adjustment-order"
          dir="ltr"
          placeholder="AAA000"
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
        />
      </div>

      {submitError && (
        <p role="alert" className="text-sm text-destructive">
          {submitError}
        </p>
      )}

      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={isBusy}>
          إلغاء
        </Button>
        <Button type="submit" disabled={!isValid || isBusy} className="gap-2">
          {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
          إضافة القيد
        </Button>
      </DialogFooter>
    </form>
  );
};

export const AdjustmentDialog: React.FC<AdjustmentDialogProps> = ({
  open,
  accountName,
  ...formProps
}) => (
  <Dialog open={open} onOpenChange={(next) => !next && formProps.onClose()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>قيد يدوي على {accountName}</DialogTitle>
        <DialogDescription>تصحيح مالي بسبب إلزامي. يظهر القيد في كشف الحساب.</DialogDescription>
      </DialogHeader>
      <AdjustmentForm {...formProps} />
    </DialogContent>
  </Dialog>
);
