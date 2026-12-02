import React from "react";
import { toast } from "sonner";
import { ReasonDialog } from "../../../components/shared/ReasonDialog";
import { useReviewSettlement } from "../hooks/useLedger";
import type { SettlementRow } from "../types";

interface RejectSettlementDialogProps {
  settlement: SettlementRow | null;
  onClose: () => void;
}

/** رفض طلب تسوية بسبب إلزامي: نفس نموذج السبب المشترك `ReasonDialog`. */
export const RejectSettlementDialog: React.FC<RejectSettlementDialogProps> = ({
  settlement,
  onClose,
}) => {
  const mutation = useReviewSettlement();

  return (
    <ReasonDialog
      open={Boolean(settlement)}
      onClose={onClose}
      title="رفض طلب التسوية"
      description={settlement ? `طلب ${settlement.account_name}، رقم الحوالة ${settlement.reference}` : ""}
      confirmLabel="رفض الطلب"
      variant="destructive"
      isPending={mutation.isPending}
      onSubmit={async (reason) => {
        if (!settlement) return null;
        try {
          await mutation.mutateAsync({ settlementId: settlement.id, approve: false, reason });
          toast.success("تم رفض الطلب");
          onClose();
          return null;
        } catch (err) {
          return err instanceof Error ? err.message : "تعذّرت العملية، حاول مرة أخرى";
        }
      }}
    />
  );
};
