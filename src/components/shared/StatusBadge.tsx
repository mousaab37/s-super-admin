import React from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "../ui/badge";
import {
  Clock,
  CheckCircle2,
  ChefHat,
  PackageCheck,
  Bike,
  CheckCheck,
  XCircle,
  ShieldCheck,
  ShieldAlert,
  Headphones,
  Store,
  User,
  AlertTriangle,
  CircleDot,
  PauseCircle,
  Wallet,
} from "lucide-react";
import type { OrderStatus, AccountStatus, UserRole, BadgeVariantType } from "../../types";

type StatusType = OrderStatus | AccountStatus | UserRole | string;

interface StatusBadgeProps {
  status: StatusType;
  customLabel?: string;
  showIcon?: boolean;
  className?: string;
}

interface StatusConfig {
  variant: BadgeVariantType;
  icon: React.ComponentType<{ className?: string }>;
  translationKey: string;
}

const statusMap: Record<string, StatusConfig> = {
  // Order Statuses
  pending: {
    variant: "warning",
    icon: Clock,
    translationKey: "statuses.pending",
  },
  preparing: {
    variant: "warning",
    icon: ChefHat,
    translationKey: "statuses.preparing",
  },
  ready_for_pickup: {
    variant: "info",
    icon: PackageCheck,
    translationKey: "statuses.ready_for_pickup",
  },
  out_for_delivery: {
    variant: "info",
    icon: Bike,
    translationKey: "statuses.out_for_delivery",
  },
  delivered: {
    variant: "success",
    icon: CheckCheck,
    translationKey: "statuses.delivered",
  },
  cancelled: {
    variant: "destructive",
    icon: XCircle,
    translationKey: "statuses.cancelled",
  },

  // Account / KYC Statuses
  approved: {
    variant: "success",
    icon: CheckCircle2,
    translationKey: "statuses.approved",
  },
  pending_approval: {
    variant: "warning",
    icon: Clock,
    translationKey: "statuses.pending_approval",
  },
  no_driver_found: {
    variant: "destructive",
    icon: XCircle,
    translationKey: "",
  },
  rejected: {
    variant: "destructive",
    icon: XCircle,
    translationKey: "statuses.rejected",
  },
  suspended: {
    variant: "destructive",
    icon: PauseCircle,
    translationKey: "statuses.suspended",
  },
  active: {
    variant: "success",
    icon: CircleDot,
    translationKey: "statuses.active",
  },
  inactive: {
    variant: "secondary",
    icon: CircleDot,
    translationKey: "statuses.inactive",
  },

  // User Roles
  admin: {
    variant: "info",
    icon: ShieldCheck,
    translationKey: "statuses.admin",
  },
  accountant: {
    variant: "success",
    icon: Wallet,
    translationKey: "statuses.accountant",
  },
  support: {
    variant: "secondary",
    icon: Headphones,
    translationKey: "statuses.support_staff",
  },
  support_staff: {
    variant: "secondary",
    icon: Headphones,
    translationKey: "statuses.support_staff",
  },
  driver: {
    variant: "warning",
    icon: Bike,
    translationKey: "statuses.driver",
  },
  restaurant_owner: {
    variant: "info",
    icon: Store,
    translationKey: "statuses.restaurant_owner",
  },
  customer: {
    variant: "secondary",
    icon: User,
    translationKey: "statuses.customer",
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  customLabel,
  showIcon = true,
  className,
}) => {
  const { t } = useTranslation();
  const config = statusMap[status] || {
    variant: "secondary",
    icon: AlertTriangle,
    translationKey: "",
  };

  const Icon = config.icon;
  const label =
    customLabel ||
    (config.translationKey ? t(config.translationKey) : status);

  return (
    <Badge variant={config.variant} className={className}>
      {showIcon && <Icon className="size-3.5 shrink-0" />}
      <span className="truncate">{label}</span>
    </Badge>
  );
};
