import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { EmptyState } from "../components/shared/EmptyState";
import { Button } from "../components/ui/button";
import { Layers } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface PlaceholderPageProps {
  title: string;
}

export const PlaceholderPage: React.FC<PlaceholderPageProps> = ({
  title,
}) => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader title={title} />

      <div className="p-4 sm:p-8">
        <EmptyState
          icon={Layers}
          title="هذه الصفحة غير متاحة بعد."
          actionLabel="العودة للوحة المؤشرات الرئيسية"
          onAction={() => navigate("/")}
        />
      </div>
    </div>
  );
};
