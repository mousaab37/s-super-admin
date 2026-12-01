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

/** زرّا «تسوية» و«قيد يدوي» مع نافذتيهما، يُستعملان في الجدول ورأس الكشف. */
export const LedgerAccountActions: React.FC<LedgerAccountActionsProps> = ({
  accountType,
  account,
  size = "sm",
}) => {
  const [open, setOpen] = useState<OpenDialog>(null);
  const close = () => setOpen(null);
  const settleDisabled = account.balance_rounded === 0;

  return (
    <>
      <span
        title={settleDisabled ? "الرصيد متوازن، لا توجد مبالغ للتسوية" : undefined}
        className="inline-flex"
      >
        <Button
          type="button"
          variant="outline"
          size={size}
          disabled={settleDisabled}
          onClick={() => setOpen("settlement")}
        >
          تسوية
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
