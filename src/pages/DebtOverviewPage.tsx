import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { DebtOverviewTable } from "../features/finance/components/DebtOverviewTable";

export const DebtOverviewPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader
      title="المتأخرون"
      subtitle="الكابتن الذي يتجاوز السقف لا تصله طلبات جديدة حتى يسدد. المطعم يستمر حتى تقرر الإدارة."
    />
    <DebtOverviewTable />
  </div>
);
