import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { RefusalCustomersTable } from "../features/users/components/RefusalCustomersTable";

export const RefusalCustomersPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader
      title="الزبائن الممنوعون"
      subtitle="يُمنع الزبون تلقائياً بعد عدد الرفضات المحدد في الإعدادات المالية"
    />
    <RefusalCustomersTable />
  </div>
);
