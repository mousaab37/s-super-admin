import React from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { formatCurrencyExact } from "../../../lib/utils";
import type { PlatformProfitReport } from "../types";

interface SettlementsSummaryCardProps {
  report: PlatformProfitReport;
}

const Line: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-center justify-between gap-3 py-2 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="font-medium tabular-nums text-foreground">{children}</span>
  </div>
);

export const SettlementsSummaryCard: React.FC<SettlementsSummaryCardProps> = ({ report }) => (
  <Card className="border bg-card">
    <CardHeader className="border-b border-border pb-3">
      <CardTitle className="text-sm font-semibold">التسويات في الفترة</CardTitle>
    </CardHeader>
    <CardContent className="divide-y divide-border px-4 py-2">
      <Line label="استُلم من الأطراف">{formatCurrencyExact(report.settlements_received)}</Line>
      <Line label="دُفع للأطراف">{formatCurrencyExact(report.settlements_paid_out)}</Line>
      <Line label="طلبات معلّقة">
        <Link to="/settlement-requests" className="text-primary hover:underline">
          {report.settlements_pending}
        </Link>
      </Line>
    </CardContent>
  </Card>
);
