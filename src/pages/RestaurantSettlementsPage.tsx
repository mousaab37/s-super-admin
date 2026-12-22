import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { LedgerBalancesTable } from "../features/finance/components/LedgerBalancesTable";

export const RestaurantSettlementsPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader
      title="أرصدة المطاعم"
      subtitle="«إله علينا» تعويضات ندفعها للمطعم. و«إلنا عليه» عمولات لم يسددها بعد، وسدادها يصل في طلبات التسوية."
    />
    <LedgerBalancesTable accountType="restaurant" />
  </div>
);
