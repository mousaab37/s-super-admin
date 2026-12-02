import { AmountRow } from "./AmountRow";
import React from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { formatCurrencyExact } from "../../../lib/utils";
import type { PlatformProfitReport } from "../types";

interface SettlementsSummaryCardProps {
  report: PlatformProfitReport;
}

export const SettlementsSummaryCard: React.FC<SettlementsSummaryCardProps> = ({ report }) => (
  <Card className="border bg-card">
    <CardHeader className="border-b border-border pb-3">
      <CardTitle className="text-sm font-semibold">التسويات في الفترة</CardTitle>
    </CardHeader>
    <CardContent className="divide-y divide-border px-4 py-2">
      <AmountRow className="py-2" label="استُلم من الأطراف">{formatCurrencyExact(report.settlements_received)}</AmountRow>
      <AmountRow className="py-2" label="دُفع للأطراف">{formatCurrencyExact(report.settlements_paid_out)}</AmountRow>
      <AmountRow className="py-2" label="طلبات معلّقة">
        <Link to="/settlement-requests" className="text-foreground underline underline-offset-2 hover:text-muted-foreground">
          {report.settlements_pending}
        </Link>
      </AmountRow>
    </CardContent>
  </Card>
);
