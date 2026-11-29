import React from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { FileQuestion, Home } from "lucide-react";

export const NotFound: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground mb-4">
        <FileQuestion className="h-8 w-8" />
      </div>
      <h1 className="text-2xl font-bold text-foreground">404 - الصفحة غير موجودة</h1>
      <p className="text-sm text-muted-foreground max-w-sm mt-2 mb-6">
        الصفحة التي تحاول الوصول إليها غير متوفرة أو تم نقلها إلى عنوان آخر.
      </p>
      <Button onClick={() => navigate("/")} className="gap-2">
        <Home className="h-4 w-4" />
        <span>العودة إلى لوحة المؤشرات</span>
      </Button>
    </div>
  );
};
