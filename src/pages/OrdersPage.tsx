import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/shared/PageHeader";
import { FilterBar, type FilterOption } from "../components/shared/FilterBar";
import { LiveOrdersBoard } from "../features/orders/components/LiveOrdersBoard";
import { OrderArchiveTable } from "../features/orders/components/OrderArchiveTable";
import { Flame, Archive } from "lucide-react";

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
      label: "الطلبات الحية (Live)",
      icon: Flame,
    },
    {
      id: "archive",
      label: "أرشيف الطلبات (Archive)",
      icon: Archive,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="إدارة وتتبع الطلبات المباشرة والأرشيف"
        subtitle="غرفة عمليات حية لمتابعة دورة حياة طلبات التوصيل، تعيين الكباتن، وتحديث الحالات في الوقت الفعلي."
      />

      {/* Unified Reusable FilterBar */}
      <div className="flex items-center justify-between pb-1">
        <FilterBar
          options={filterOptions}
          value={activeTab}
          onChange={handleTabChange}
        />
      </div>

      {activeTab === "live" ? (
        <LiveOrdersBoard initialSearch={initialSearch} />
      ) : (
        <OrderArchiveTable initialSearch={initialSearch} />
      )}
    </div>
  );
};
