import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { LedgerBalancesTable } from "../features/finance/components/LedgerBalancesTable";

export const RestaurantSettlementsPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader
      title="أرصدة المطاعم"
      subtitle="الرصيد السالب دين على المطعم للمنصة (العمولات). والرصيد الموجب للمطعم (تعويض خصومات المنصة). تُسجَّل التسويات في مرحلة لاحقة."
    />
    <LedgerBalancesTable accountType="restaurant" />
  </div>
);
