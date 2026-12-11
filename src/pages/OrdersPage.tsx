import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/shared/PageHeader";
import { FilterBar, type FilterOption } from "../components/shared/FilterBar";
import { LiveOrdersBoard } from "../features/orders/components/LiveOrdersBoard";
import { OrderArchiveTable } from "../features/orders/components/OrderArchiveTable";
export const OrdersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "archive" ? "archive" : "live";
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const initialSearch = searchParams.get("search") ?? "";

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    setSearchParams(val === "archive" ? { tab: "archive" } : {});
  };

  const filterOptions: FilterOption<string>[] = [
    {
      id: "live",
      label: "الطلبات الجارية",
    },
    {
      id: "archive",
      label: "الأرشيف",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="الطلبات"
        actions={<FilterBar options={filterOptions} value={activeTab} onChange={handleTabChange} ariaLabel="عرض الطلبات" />}
      />

      {activeTab === "live" ? (
        <LiveOrdersBoard initialSearch={initialSearch} />
      ) : (
        <OrderArchiveTable initialSearch={initialSearch} />
      )}
    </div>
  );
};
