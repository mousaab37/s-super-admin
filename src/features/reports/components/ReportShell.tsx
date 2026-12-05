import React from "react";
import { RefreshCw } from "lucide-react";
import { PageHeader } from "../../../components/shared/PageHeader";
import { Button } from "../../../components/ui/button";
import { ProfitRangeFilter } from "../../finance/components/ProfitRangeFilter";
import type { RangeSelection } from "../../finance/profitRange";

export const REPORT_RULE_NOTE =
  "عدد الطلبات = كل الطلبات المسلَّمة في الفترة. المبالغ = طلبات النظام المالي فقط، فتطابق صفحة المالية. الطلبات قبل النظام المالي لا تدخل في المبالغ.";

interface ReportShellProps {
  title: string;
  note?: string;
  selection: RangeSelection;
  onSelectionChange: (value: RangeSelection) => void;
  complete: boolean;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isFetching: boolean;
  isEmpty: boolean;
  onRefetch: () => void;
  children: React.ReactNode;
}

export const ReportShell: React.FC<ReportShellProps> = ({
  title,
  note = REPORT_RULE_NOTE,
  selection,
  onSelectionChange,
  complete,
  isLoading,
  isError,
  error,
  isFetching,
  isEmpty,
  onRefetch,
  children,
}) => (
  <div className="space-y-6">
    <PageHeader
      title={title}
      subtitle={note}
      actions={
        <Button variant="outline" size="sm" onClick={onRefetch} disabled={isFetching || !complete} className="gap-1.5">
          <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
          <span>تحديث</span>
        </Button>
      }
    />
    <ProfitRangeFilter value={selection} onChange={onSelectionChange} />
    {!complete ? (
      <div className="py-12 text-center text-muted-foreground text-sm">اختر التاريخين.</div>
    ) : isLoading ? (
      <div className="py-12 text-center text-muted-foreground text-sm">جارٍ التحميل...</div>
    ) : isError ? (
      <div className="py-12 text-center space-y-3">
        <p className="text-sm text-destructive">{error instanceof Error ? error.message : "تعذّر تحميل التقرير"}</p>
        <Button variant="outline" size="sm" onClick={onRefetch}>
          إعادة المحاولة
        </Button>
      </div>
    ) : isEmpty ? (
      <div className="py-12 text-center text-muted-foreground text-sm">لا بيانات في هذه الفترة.</div>
    ) : (
      children
    )}
  </div>
);
