import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { ContactSettingsTab } from "../features/settings/components/ContactSettingsTab";
import { useAuthStore } from "../store/authStore";
import { hasPermission } from "../lib/roles";

export const AppContactPage: React.FC = () => {
  const { user } = useAuthStore();
  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="التواصل والروابط"
        subtitle="رقم وبريد كل تطبيق، وزر «تواصل مع الدعم»، وروابط الانضمام والسوشيال."
      />
      <ContactSettingsTab canEdit={hasPermission(user, "settings.edit")} userId={user?.id ?? null} />
    </div>
  );
};
