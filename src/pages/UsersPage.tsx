import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Headphones,
  ShieldCheck,
  Wallet,
  UserX,
  MoreVertical,
  Plus,
  KeyRound,
  UserCog,
  Power,
  RefreshCw,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { StatusBadge } from "../components/shared/StatusBadge";
import { FilterBar } from "../components/shared/FilterBar";
import { MetricCard } from "../components/shared/MetricCard";
import { ResetPasswordModal } from "../components/shared/ResetPasswordModal";
import { Button } from "../components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { AddStaffModal } from "../features/staff/components/AddStaffModal";
import { StaffActionDialog, type StaffAction } from "../features/staff/components/StaffActionDialog";
import { useStaffList } from "../features/staff/hooks/useStaff";
import type { StaffMember, StaffRole } from "../features/staff/types";
import { useAuthStore } from "../store/authStore";
import { formatDate } from "../lib/utils";
import { ROLE_LABELS, useCan } from "../lib/roles";

const ROLE_BADGE_STATUS: Record<StaffRole, string> = {
  admin: "admin",
  support: "support_staff",
  accountant: "accountant",
};

type RoleFilter = "all" | StaffRole;
type StatusFilter = "all" | "active" | "suspended";

export const UsersPage: React.FC = () => {
  const canManage = useCan("staff.manage");
  const currentUserId = useAuthStore((s) => s.user?.id);
  const { data, isLoading, isError, refetch, isFetching } = useStaffList(canManage);
  const staff = useMemo(() => data ?? [], [data]);

  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState<{ action: StaffAction; member: StaffMember } | null>(
    null,
  );
  const [resetTarget, setResetTarget] = useState<StaffMember | null>(null);

  const countByRole = (role: StaffRole) => staff.filter((s) => s.role === role).length;
  const suspendedCount = staff.filter((s) => !s.is_active).length;

  const filteredStaff = useMemo(
    () =>
      staff.filter((s) => {
        if (roleFilter !== "all" && s.role !== roleFilter) return false;
        if (statusFilter === "active" && !s.is_active) return false;
        if (statusFilter === "suspended" && s.is_active) return false;
        return true;
      }),
    [staff, roleFilter, statusFilter],
  );

  const columns = useMemo<ColumnDef<StaffMember>[]>(
    () => [
      {
        id: "name",
        header: "الاسم",
        accessorFn: (s) => [s.full_name, s.username, s.phone].filter(Boolean).join(" "),
        cell: ({ row }) => (
          <p className="font-medium text-foreground">{row.original.full_name || "—"}</p>
        ),
      },
      {
        id: "username",
        header: "اسم المستخدم",
        enableSorting: false,
        enableGlobalFilter: false,
        accessorFn: (s) => s.username ?? "",
        cell: ({ row }) => (
          <span className="font-mono text-xs" dir="ltr">
            {row.original.username ?? "—"}
          </span>
        ),
      },
      {
        id: "phone",
        header: "الهاتف",
        enableSorting: false,
        enableGlobalFilter: false,
        meta: { hideOnMobile: true },
        accessorFn: (s) => s.phone ?? "",
        cell: ({ row }) => (
          <span className="text-xs" dir="ltr">
            {row.original.phone || "—"}
          </span>
        ),
      },
      {
        id: "role",
        header: "الدور",
        enableSorting: false,
        enableGlobalFilter: false,
        accessorFn: (s) => ROLE_LABELS[s.role],
        cell: ({ row }) => (
          <StatusBadge
            status={ROLE_BADGE_STATUS[row.original.role]}
            customLabel={ROLE_LABELS[row.original.role]}
          />
        ),
      },
      {
        id: "status",
        header: "الحالة",
        enableSorting: false,
        enableGlobalFilter: false,
        accessorFn: (s) => (s.is_active ? "نشط" : "موقوف"),
        cell: ({ row }) => (
          <StatusBadge
            status={row.original.is_active ? "active" : "suspended"}
            customLabel={row.original.is_active ? "نشط" : "موقوف"}
            showIcon={false}
          />
        ),
      },
      {
        id: "last_sign_in",
        header: "آخر دخول",
        enableGlobalFilter: false,
        meta: { hideOnMobile: true },
        accessorFn: (s) => s.last_sign_in_at ?? "",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.last_sign_in_at ? formatDate(row.original.last_sign_in_at) : "لم يدخل بعد"}
          </span>
        ),
      },
      {
        id: "created_at",
        header: "تاريخ الإضافة",
        enableGlobalFilter: false,
        meta: { hideOnMobile: true },
        accessorFn: (s) => s.created_at,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">{formatDate(row.original.created_at)}</span>
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        enableGlobalFilter: false,
        meta: { align: "end" },
        cell: ({ row }) => {
          const member = row.original;
          // The server rejects changes on your own account, so no actions on your own row.
          if (member.id === currentUserId) return null;
          return (
            <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="إجراءات الموظف">
                    <MoreVertical className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52 text-xs">
                  <DropdownMenuLabel>إجراءات الموظف</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setActionTarget({ action: "role", member })}
                    className="gap-2 cursor-pointer"
                  >
                    <UserCog className="w-3.5 h-3.5" />
                    <span>تغيير الدور</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setActionTarget({ action: "active", member })}
                    className="gap-2 cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{member.is_active ? "إيقاف الحساب" : "تنشيط الحساب"}</span>
                  </DropdownMenuItem>
                  {member.role !== "admin" && (
                    <DropdownMenuItem
                      onClick={() => setResetTarget(member)}
                      className="gap-2 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>إعادة تعيين كلمة السر</span>
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [currentUserId],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="الموظفون"
        subtitle="حسابات الدخول إلى لوحة الإدارة وأدوارها: مدير النظام، دعم فني، محاسب."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </Button>
            <Button size="sm" onClick={() => setIsAddOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              <span>إضافة موظف</span>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard title="المدراء" value={countByRole("admin")} icon={ShieldCheck} />
        <MetricCard title="الدعم الفني" value={countByRole("support")} icon={Headphones} />
        <MetricCard title="المحاسبون" value={countByRole("accountant")} icon={Wallet} />
        <MetricCard title="الموقوفون" value={suspendedCount} icon={UserX} />
      </div>

      <DataTable
        columns={columns}
        data={filteredStaff}
        isLoading={isLoading}
        isError={isError}
        errorMessage="تعذّر تحميل الموظفين."
        searchPlaceholder="بحث بالاسم أو اسم المستخدم أو الهاتف..."
        emptyTitle={
          staff.length === 0
            ? "لا يوجد موظفون بعد."
            : "لا يوجد موظفون مطابقون لشروط التصفية الحالية."
        }
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <FilterBar
              value={roleFilter}
              onChange={setRoleFilter}
              ariaLabel="تصفية حسب الدور"
              options={[
                { id: "all", label: "الكل", count: staff.length },
                { id: "admin", label: "مدير", count: countByRole("admin") },
                { id: "support", label: "دعم", count: countByRole("support") },
                { id: "accountant", label: "محاسب", count: countByRole("accountant") },
              ]}
            />
            <FilterBar
              value={statusFilter}
              onChange={setStatusFilter}
              ariaLabel="تصفية حسب الحالة"
              options={[
                { id: "all", label: "كل الحالات" },
                { id: "active", label: "نشط", count: staff.length - suspendedCount },
                { id: "suspended", label: "موقوف", count: suspendedCount },
              ]}
            />
          </div>
        }
      />

      <AddStaffModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />

      {actionTarget && (
        <StaffActionDialog
          action={actionTarget.action}
          target={actionTarget.member}
          onClose={() => setActionTarget(null)}
        />
      )}

      {resetTarget && (
        <ResetPasswordModal
          isOpen
          onClose={() => setResetTarget(null)}
          userId={resetTarget.id}
          displayName={resetTarget.full_name || resetTarget.username || "الموظف"}
          username={resetTarget.username}
        />
      )}
    </div>
  );
};
