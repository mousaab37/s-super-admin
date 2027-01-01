import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { RefusalCompensationsTable } from "../features/finance/components/RefusalCompensationsTable";
import { SettlementRequestsTable } from "../features/finance/components/SettlementRequestsTable";
import { usePendingRefusals } from "../features/finance/hooks/useLedger";

export const SettlementRequestsPage: React.FC = () => {
  const pendingRefusals = usePendingRefusals().data?.length ?? 0;
  return (
    <div className="space-y-6">
      <PageHeader
        title="طلبات التسوية"
        subtitle="طلبات سداد المديونية التي يرسلها المطعم أو الكابتن من تطبيقه، وتعويضات الكباتن عن رفض الزبون الاستلام. لا يتحرك الرصيد قبل التأكيد."
      />
      <Tabs defaultValue="settlements">
        <TabsList>
          <TabsTrigger value="settlements">التسويات</TabsTrigger>
          <TabsTrigger value="refusals">
            تعويضات رفض الاستلام{pendingRefusals > 0 && ` (${pendingRefusals})`}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="settlements">
          <SettlementRequestsTable />
        </TabsContent>
        <TabsContent value="refusals">
          <RefusalCompensationsTable />
        </TabsContent>
      </Tabs>
    </div>
  );
};
