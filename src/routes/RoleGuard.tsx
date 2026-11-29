import React from "react";
import { Link } from "react-router-dom";
import { ShieldAlert, ArrowRight, LayoutDashboard } from "lucide-react";
import { useAuthStore } from "../store/authStore";
import { Button } from "../components/ui/button";

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles?: Array<"super_admin" | "admin" | "support" | "support_staff">;
  fallbackTitle?: string;
  fallbackMessage?: string;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  children,
  allowedRoles = ["super_admin", "admin"],
  fallbackTitle = "صلاحيات الوصول مقيدة",
  fallbackMessage = "هذا القسم مخصص حصرياً للمدراء ومسؤولي النظام (Admin). لا تملك رتبتك الحالية الصلاحية الكافية لعرض هذه البيانات أو إجراء التسويات المالية.",
}) => {
  const { user } = useAuthStore();

  const userRole = user?.role || "support";
  const hasAccess = allowedRoles.includes(userRole);

  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 mb-4 border border-rose-200 dark:border-rose-900/50">
          <ShieldAlert className="w-12 h-12" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">{fallbackTitle}</h2>
        <p className="text-xs text-muted-foreground max-w-md mb-6 leading-relaxed">
          {fallbackMessage}
        </p>
        <div className="flex items-center gap-2">
          <Button size="sm" asChild className="gap-1.5">
            <Link to="/">
              <LayoutDashboard className="w-4 h-4" />
              <span>العودة للوحة العمليات الرئيسية</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
