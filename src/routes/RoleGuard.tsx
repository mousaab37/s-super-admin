import React from "react";
import { Link } from "react-router-dom";
import { ShieldAlert, ArrowRight, LayoutDashboard } from "lucide-react";
import { useAuthStore } from "../store/authStore";
import { Button } from "../components/ui/button";
import { hasPermission, type Permission } from "../lib/roles";

interface RoleGuardProps {
  children: React.ReactNode;
  permission: Permission;
  fallbackTitle?: string;
  fallbackMessage?: string;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  children,
  permission,
  fallbackTitle = "صلاحيات الوصول مقيدة",
  fallbackMessage = "لا يملك دورك صلاحية عرض هذا القسم.",
}) => {
  const { user } = useAuthStore();

  const hasAccess = hasPermission(user, permission);

  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
        <div className="p-4 rounded-lg bg-destructive/10 text-destructive mb-4 border border-destructive/30">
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
