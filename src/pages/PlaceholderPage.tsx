import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { EmptyState } from "../components/shared/EmptyState";
import { Button } from "../components/ui/button";
import { Layers } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface PlaceholderPageProps {
  title: string;
  subtitle: string;
  milestonePhase: string;
}

export const PlaceholderPage: React.FC<PlaceholderPageProps> = ({
  title,
  subtitle,
  milestonePhase,
}) => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        subtitle={subtitle}
      />

      <div className="p-4 sm:p-8">
        <EmptyState
          icon={Layers}
          title={`قسم ${title}`}
          description={`تم تجهيز الهيكل الأساسي والمكونات المشتركة في المرحلة الأولى (Milestone 1). سيتم ربط هذا القسم بالبيانات الحية وواجهات التحكم الكاملة في ${milestonePhase}.`}
          actionLabel="العودة للوحة المؤشرات الرئيسية"
          onAction={() => navigate("/")}
        />
      </div>
    </div>
  );
};
