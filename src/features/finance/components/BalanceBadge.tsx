import React from "react";
import { Badge } from "../../../components/ui/badge";
import { balanceLabel, type BalanceTone } from "../ledgerLabels";

const TONE_VARIANT: Record<BalanceTone, "warning" | "success" | "secondary"> = {
  warning: "warning",
  success: "success",
  muted: "secondary",
};

interface BalanceBadgeProps {
  amount: number;
  /** المبلغ المعروض بجانب النص (بلا إشارة). إن غاب يُعرض النص وحده. */
  formattedAbs?: string;
}

export const BalanceBadge: React.FC<BalanceBadgeProps> = ({ amount, formattedAbs }) => {
  const label = balanceLabel(amount);
  return (
    <Badge variant={TONE_VARIANT[label.tone]}>
      {label.text}
      {formattedAbs && amount !== 0 ? <span className="tabular-nums">{formattedAbs}</span> : null}
    </Badge>
  );
};
