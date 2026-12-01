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
import { Label } from "../../../components/ui/label";
import { Textarea } from "../../../components/ui/textarea";
import { useReviewSettlement } from "../hooks/useLedger";
import type { SettlementRow } from "../types";

interface RejectSettlementDialogProps {
  settlement: SettlementRow | null;
  onClose: () => void;
}

const MIN_REASON = 3;

const RejectForm: React.FC<{ settlement: SettlementRow; onClose: () => void }> = ({
  settlement,
  onClose,
}) => {
  const mutation = useReviewSettlement();
  const [reason, setReason] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const trimmed = reason.trim();
  const isValid = trimmed.length >= MIN_REASON;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || mutation.isPending) return;
    setSubmitError(null);
    mutation.mutate(
      { settlementId: settlement.id, approve: false, reason: trimmed },
      {
        onSuccess: () => {
          toast.success("تم رفض الطلب");
          onClose();
        },
        onError: (err) => setSubmitError(err.message),
      }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="reject-reason">سبب الرفض</Label>
        <Textarea
          id="reject-reason"
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          aria-invalid={reason !== "" && !isValid}
        />
        {reason !== "" && !isValid && (
          <p className="text-xs text-destructive">اكتب السبب (3 أحرف على الأقل)</p>
        )}
      </div>
      {submitError && (
        <p role="alert" className="text-sm text-destructive">
          {submitError}
        </p>
      )}
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          إلغاء
        </Button>
        <Button
          type="submit"
          variant="destructive"
          disabled={!isValid || mutation.isPending}
          className="gap-2"
        >
          {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          رفض الطلب
        </Button>
      </DialogFooter>
    </form>
  );
};

export const RejectSettlementDialog: React.FC<RejectSettlementDialogProps> = ({
  settlement,
  onClose,
}) => (
  <Dialog open={Boolean(settlement)} onOpenChange={(next) => !next && onClose()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>رفض طلب التسوية</DialogTitle>
        <DialogDescription>
          {settlement ? `طلب ${settlement.account_name}، رقم الحوالة ${settlement.reference}` : ""}
        </DialogDescription>
      </DialogHeader>
      {settlement && <RejectForm settlement={settlement} onClose={onClose} />}
    </DialogContent>
  </Dialog>
);
