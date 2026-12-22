import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { LedgerBalancesTable } from "../features/finance/components/LedgerBalancesTable";

export const DriverSettlementsPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader
      title="أرصدة الكباتن"
      subtitle="«إله علينا» مستحقات ندفعها للكابتن. و«إلنا عليه» حصة المنصة التي لم يسددها بعد، وسدادها يصل في طلبات التسوية."
    />
    <LedgerBalancesTable accountType="driver" />
  </div>
);
