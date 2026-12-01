import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";

const MIN_REASON = 3;

interface ReasonDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  variant?: "destructive" | "default";
  isPending: boolean;
  /** يرجع رسالة الخطأ العربية إن فشلت العملية، أو null عند النجاح. */
  onSubmit: (reason: string) => Promise<string | null>;
}

type ReasonFormProps = Pick<
  ReasonDialogProps,
  "onClose" | "confirmLabel" | "variant" | "isPending" | "onSubmit"
>;

const ReasonForm: React.FC<ReasonFormProps> = ({
  onClose,
  confirmLabel,
  variant = "destructive",
  isPending,
  onSubmit,
}) => {
  const [reason, setReason] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const trimmed = reason.trim();
  const isValid = trimmed.length >= MIN_REASON;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || isPending) return;
    setSubmitError(null);
    const error = await onSubmit(trimmed);
    if (error) setSubmitError(error);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="reason-dialog-input">السبب</Label>
        <Textarea
          id="reason-dialog-input"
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
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          إلغاء
        </Button>
        <Button type="submit" variant={variant} disabled={!isValid || isPending} className="gap-2">
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {confirmLabel}
        </Button>
      </DialogFooter>
    </form>
  );
};

/** نافذة تأكيد بسبب إلزامي (3 أحرف على الأقل). الحقل يُصفَّر عند كل فتح. */
export const ReasonDialog: React.FC<ReasonDialogProps> = ({
  open,
  title,
  description,
  ...formProps
}) => (
  <Dialog open={open} onOpenChange={(next) => !next && !formProps.isPending && formProps.onClose()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="leading-relaxed">{description}</DialogDescription>
      </DialogHeader>
      {open && <ReasonForm {...formProps} />}
    </DialogContent>
  </Dialog>
);
