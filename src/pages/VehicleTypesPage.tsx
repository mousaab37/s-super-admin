import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { VehicleTypesTab } from "../features/vehicles/components/VehicleTypesTab";
import { useAuthStore } from "../store/authStore";
import { hasPermission } from "../lib/roles";

export const VehicleTypesPage: React.FC = () => {
  const { user } = useAuthStore();
  const canEdit = hasPermission(user, "settings.edit");

  return (
    <div className="space-y-6">
      <PageHeader title="أنواع المركبات" subtitle="المركبات التي يختارها الكباتن عند التسجيل" />
      <VehicleTypesTab canEdit={canEdit} />
    </div>
  );
};
