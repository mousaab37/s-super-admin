import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { LedgerBalancesTable } from "../features/finance/components/LedgerBalancesTable";

export const DriverSettlementsPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader
      title="أرصدة الكباتن"
      subtitle="الرصيد السالب حصة المنصة من رسوم التوصيل. والموجب مستحقات التوصيل المجاني."
    />
    <LedgerBalancesTable accountType="driver" />
  </div>
);
