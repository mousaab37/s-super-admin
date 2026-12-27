import React from "react";
import { Button } from "../ui/button";

export const LoadError: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
  <div role="alert" className="p-4 text-center text-xs text-muted-foreground border border-dashed rounded-lg space-y-2">
    <div>تعذّر تحميل البيانات</div>
    <Button type="button" variant="outline" size="sm" onClick={onRetry}>
      إعادة المحاولة
    </Button>
  </div>
);
