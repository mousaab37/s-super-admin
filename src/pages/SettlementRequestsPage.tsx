import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { SettlementRequestsTable } from "../features/finance/components/SettlementRequestsTable";

export const SettlementRequestsPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader
      title="طلبات التسوية"
      subtitle="طلبات سداد المديونية التي يرسلها المطعم أو الكابتن من تطبيقه. لا يتحرك الرصيد قبل التأكيد."
    />
    <SettlementRequestsTable />
  </div>
);
