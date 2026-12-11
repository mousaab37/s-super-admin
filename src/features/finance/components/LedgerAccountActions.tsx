import React, { useState } from "react";
import { Button } from "../../../components/ui/button";
import { AdjustmentDialog } from "./AdjustmentDialog";
import { RecordSettlementDialog } from "./RecordSettlementDialog";
import type { LedgerAccountRef, LedgerAccountType } from "../types";

interface LedgerAccountActionsProps {
  accountType: LedgerAccountType;
  account: LedgerAccountRef;
  size?: "sm" | "default";
}

type OpenDialog = "settlement" | "adjustment" | null;

/** زرّا «دفع للطرف» و«قيد يدوي» مع نافذتيهما، يُستعملان في الجدول ورأس الكشف. */
export const LedgerAccountActions: React.FC<LedgerAccountActionsProps> = ({
  accountType,
  account,
  size = "sm",
}) => {
  const [open, setOpen] = useState<OpenDialog>(null);
  const close = () => setOpen(null);
  // Only the platform's payment to the party is recorded here; debt repayment comes from the party's own app.
  const settleDisabled = account.balance_rounded <= 0;
  const settleTitle =
    account.balance_rounded === 0
      ? "الرصيد متوازن"
      : account.balance_rounded < 0
        ? "سداد الدين يُرسله المطعم أو الكابتن من تطبيقه، ويظهر في طلبات التسوية"
        : undefined;

  return (
    <>
      <span
        title={settleTitle}
        className="inline-flex"
      >
        <Button
          type="button"
          variant="outline"
          size={size}
          disabled={settleDisabled}
          onClick={() => setOpen("settlement")}
        >
          دفع للطرف
        </Button>
      </span>
      <Button type="button" variant="outline" size={size} onClick={() => setOpen("adjustment")}>
        قيد يدوي
      </Button>

      <RecordSettlementDialog
        open={open === "settlement"}
        onClose={close}
        accountType={accountType}
        accountId={account.account_id}
        accountName={account.account_name}
        balanceRounded={account.balance_rounded}
      />
      <AdjustmentDialog
        open={open === "adjustment"}
        onClose={close}
        accountType={accountType}
        accountId={account.account_id}
        accountName={account.account_name}
      />
    </>
  );
};
