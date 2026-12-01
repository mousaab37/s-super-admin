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
import { formatCurrency } from "../../../lib/utils";
import { DEFAULT_ROUNDING_UNIT, useRecordSettlement, useRoundingUnit } from "../hooks/useLedger";
import {
  SETTLEMENT_DIRECTION_LABELS_AR,
  SETTLEMENT_METHOD_LABELS_AR,
  settlementMethodLabel,
} from "../ledgerLabels";
import type { LedgerAccountType, SettlementDirection, SettlementMethod } from "../types";

export interface RecordSettlementDialogProps {
  open: boolean;
  onClose: () => void;
  accountType: LedgerAccountType;
  accountId: string;
  accountName: string;
  /** الرصيد المقرَّب من السيرفر، يُستعمل لاقتراح الاتجاه والمبلغ فقط. */
  balanceRounded: number;
}

const MIN_REFERENCE = 3;

const RecordSettlementForm: React.FC<Omit<RecordSettlementDialogProps, "open">> = ({
  onClose,
  accountType,
  accountId,
  accountName,
  balanceRounded,
}) => {
  const roundingUnit = useRoundingUnit().data ?? DEFAULT_ROUNDING_UNIT;
  const mutation = useRecordSettlement();
  const [direction, setDirection] = useState<SettlementDirection>(
    balanceRounded > 0 ? "to_party" : "to_platform"
  );
  const [amountText, setAmountText] = useState(
    balanceRounded === 0 ? "" : String(Math.abs(balanceRounded))
  );
  const [method, setMethod] = useState<SettlementMethod>("shamcash");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const amount = Number(amountText);
  const trimmedReference = reference.trim();

  let amountError: string | null = null;
  if (amountText.trim() === "" || !Number.isFinite(amount) || amount <= 0) {
    amountError = "أدخل مبلغاً أكبر من صفر";
  } else if (amount % roundingUnit !== 0) {
    amountError = `المبلغ يجب أن يكون من مضاعفات ${roundingUnit} ل.س`;
  }
  const referenceError =
    trimmedReference.length < MIN_REFERENCE ? "رقم الحوالة 3 أحرف على الأقل" : null;
  const isValid = !amountError && !referenceError;

  const summary = isValid
    ? direction === "to_platform"
      ? `سيُسجَّل استلام ${formatCurrency(amount)} من ${accountName} عبر ${settlementMethodLabel(method)}، رقم ${trimmedReference}`
      : `سيُسجَّل دفع ${formatCurrency(amount)} إلى ${accountName} عبر ${settlementMethodLabel(method)}، رقم ${trimmedReference}`
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || mutation.isPending) return;
    setSubmitError(null);
    mutation.mutate(
      {
        accountType,
        accountId,
        direction,
        amount,
        method,
        reference: trimmedReference,
        note: note.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success("تم تسجيل التسوية");
          onClose();
        },
        onError: (err) => setSubmitError(err.message),
      }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label>الاتجاه</Label>
        <Select value={direction} onValueChange={(v) => setDirection(v as SettlementDirection)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(SETTLEMENT_DIRECTION_LABELS_AR) as SettlementDirection[]).map((key) => (
              <SelectItem key={key} value={key}>
                {SETTLEMENT_DIRECTION_LABELS_AR[key]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="settlement-amount">المبلغ (ل.س)</Label>
        <Input
          id="settlement-amount"
          type="number"
          inputMode="numeric"
          min={0}
          dir="ltr"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          aria-invalid={Boolean(amountError) && amountText !== ""}
        />
        {amountError && amountText !== "" && (
          <p className="text-xs text-destructive">{amountError}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label>الطريقة</Label>
        <Select value={method} onValueChange={(v) => setMethod(v as SettlementMethod)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(SETTLEMENT_METHOD_LABELS_AR) as SettlementMethod[]).map((key) => (
              <SelectItem key={key} value={key}>
                {SETTLEMENT_METHOD_LABELS_AR[key]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="settlement-reference">رقم الحوالة</Label>
        <Input
          id="settlement-reference"
          dir="ltr"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          aria-invalid={Boolean(referenceError) && reference !== ""}
        />
        {referenceError && reference !== "" && (
          <p className="text-xs text-destructive">{referenceError}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="settlement-note">ملاحظة (اختياري)</Label>
        <Textarea
          id="settlement-note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      {summary && (
        <p className="rounded-lg border border-border bg-muted/30 p-3 text-sm">{summary}</p>
      )}
      {submitError && (
        <p role="alert" className="text-sm text-destructive">
          {submitError}
        </p>
      )}

      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          إلغاء
        </Button>
        <Button type="submit" disabled={!isValid || mutation.isPending} className="gap-2">
          {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          تسجيل التسوية
        </Button>
      </DialogFooter>
    </form>
  );
};

export const RecordSettlementDialog: React.FC<RecordSettlementDialogProps> = ({
  open,
  ...formProps
}) => (
  <Dialog open={open} onOpenChange={(next) => !next && formProps.onClose()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>تسوية مع {formProps.accountName}</DialogTitle>
        <DialogDescription>
          سجّل تسوية تمت خارج التطبيق. يتحرك الرصيد فوراً بعد التسجيل.
        </DialogDescription>
      </DialogHeader>
      <RecordSettlementForm {...formProps} />
    </DialogContent>
  </Dialog>
);
