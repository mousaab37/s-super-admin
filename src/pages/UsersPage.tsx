import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Headphones,
  Search,
  UserCheck,
  UserX,
  UserCog,
  Shield,
  ShieldAlert,
  MoreVertical,
  ShieldCheck,
  Plus,
  Trash2,
  Mail,
  Phone,
  Clock,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { StatusBadge } from "../components/shared/StatusBadge";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";
import { FilterBar } from "../components/shared/FilterBar";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card } from "../components/ui/card";
import { Label } from "../components/ui/label";
import { SyrianPhoneInput } from "../components/shared/SyrianPhoneInput";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { ChangeRoleModal } from "../features/users/components/ChangeRoleModal";
import { ToggleUserStatusModal } from "../features/users/components/ToggleUserStatusModal";
import { useMockStore } from "../services/mock/mockStore";
import { useAuthStore } from "../store/authStore";
import { formatDate } from "../lib/utils";
import type { UserProfile } from "../types";
import { isSuperAdmin as checkSuperAdmin } from "../lib/roles";

const ROLE_LABELS: Record<string, { label: string; status: string }> = {
  admin: { label: "مشرف", status: "admin" },
  support: { label: "دعم فني", status: "support_staff" },
};

export const UsersPage: React.FC = () => {
  const { t } = useTranslation();
  const { user: currentAdmin } = useAuthStore();
  const { users, addSupportStaff, deleteSupportStaff } = useMockStore();

  const [roleFilter, setRoleFilter] = useState<"all" | "support" | "admin">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const [detailsUser, setDetailsUser] = useState<UserProfile | null>(null);
  const [staffToDelete, setStaffToDelete] = useState<UserProfile | null>(null);

  // Modals state
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);

  // Add staff form
  const [staffForm, setStaffForm] = useState({
    fullName: "",
    username: "",
    email: "",
    phone: "",
    whatsappNumber: "",
    role: "support" as "support" | "admin",
    entityName: "فريق الدعم الفني - وردية الصباح",
    city: "دير الزور",
  });

  // Strict Role permissions gate
  const isSuperAdmin =
    checkSuperAdmin(currentAdmin);

  // Filter ONLY support people and platform admins (No restaurants, no drivers, no clients)
  const supportUsers = users.filter((u) => u.role === "support" || u.role === "admin");

  const filteredUsers = useMemo(
    () =>
      supportUsers.filter((u) => {
        if (roleFilter !== "all" && u.role !== roleFilter) return false;
        if (statusFilter === "active" && !u.isActive) return false;
        if (statusFilter === "suspended" && u.isActive) return false;
        return true;
      }),
    [supportUsers, roleFilter, statusFilter],
  );

  const supportCount = supportUsers.filter((u) => u.role === "support").length;
  const adminCount = supportUsers.filter((u) => u.role === "admin").length;
  const activeCount = supportUsers.filter((u) => u.isActive).length;

  const handleOpenChangeRole = (target: UserProfile) => {
    if (!isSuperAdmin) {
      toast.error("صلاحية غير كافية: تعديل رتب الموظفين مقتصر على مسؤول النظام (Admin).");
      return;
    }
    setSelectedUser(target);
    setIsRoleModalOpen(true);
  };

  const handleOpenToggleStatus = (target: UserProfile) => {
    if (!isSuperAdmin) {
      toast.error("صلاحية غير كافية: تجميد أو تنشيط الحسابات مقتصر على مسؤول النظام (Admin).");
      return;
    }
    setSelectedUser(target);
    setIsStatusModalOpen(true);
  };

  const handleDeleteStaff = (target: UserProfile) => {
    if (target.id === currentAdmin?.id) {
      toast.error("لا يمكنك حذف حسابك الشخصي الحالي.");
      return;
    }
    setStaffToDelete(target);
  };

  const handleSaveAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.fullName.trim()) {
      toast.error("يرجى إدخال اسم الموظف.");
      return;
    }
    if (!staffForm.email.trim() || !staffForm.email.includes("@")) {
      toast.error("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }

    addSupportStaff(
      {
        fullName: staffForm.fullName.trim(),
        username: staffForm.username.trim() || `staff_${Date.now().toString().slice(-4)}`,
        email: staffForm.email.trim(),
        phone: staffForm.phone.trim(),
        whatsappNumber: staffForm.whatsappNumber.trim() || staffForm.phone.trim(),
        role: staffForm.role,
        entityName: staffForm.entityName.trim() || "فريق الدعم الفني",
        city: staffForm.city.trim() || "دير الزور",
        isActive: true,
        avatarUrl: `https://images.unsplash.com/photo-${1500000000000 + (supportUsers.length % 6) * 1234}?w=150&auto=format&fit=crop&q=80`,
      },
      currentAdmin?.fullName || "مسؤول النظام"
    );

    toast.success(`تمت إضافة الموظف "${staffForm.fullName}" إلى فريق الدعم بنجاح.`);
    setIsAddStaffOpen(false);
  };

  const columns: ColumnDef<UserProfile>[] = [
    {
      id: "staff",
      header: "الموظف",
      enableSorting: false,
      accessorFn: (u) => [u.fullName, u.email, u.phone, u.username, u.entityName].filter(Boolean).join(" "),
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-foreground">{row.original.fullName}</p>
          <p className="text-xs text-muted-foreground" dir="ltr">
            @{row.original.username}
          </p>
        </div>
      ),
    },
    {
      id: "role",
      header: "الدور",
      enableSorting: false,
      enableGlobalFilter: false,
      accessorFn: (u) => ROLE_LABELS[u.role]?.label ?? "",
      cell: ({ row }) => {
        const meta = ROLE_LABELS[row.original.role] || ROLE_LABELS.support;
        return <StatusBadge status={meta.status} customLabel={meta.label} showIcon={false} />;
      },
    },
    {
      id: "phone",
      header: "الهاتف",
      enableSorting: false,
      enableGlobalFilter: false,
      meta: { hideOnMobile: true },
      accessorFn: (u) => u.phone,
      cell: ({ row }) => <span dir="ltr">{row.original.phone}</span>,
    },
    {
      id: "status",
      header: "الحالة",
      enableSorting: false,
      enableGlobalFilter: false,
      accessorFn: (u) => (u.isActive ? "نشط" : "مجمد"),
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.isActive ? "active" : "suspended"}
          customLabel={row.original.isActive ? "نشط" : "مجمد"}
          showIcon={false}
        />
      ),
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableGlobalFilter: false,
      meta: { align: "end" },
      cell: ({ row }) => {
        const u = row.original;
        return (
          <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0 cursor-pointer" aria-label="خيارات الموظف">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="text-xs w-44">
                <DropdownMenuLabel>خيارات الموظف</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => handleOpenChangeRole(u)}
                  disabled={!isSuperAdmin}
                  className="gap-2 cursor-pointer"
                >
                  <UserCog className="w-3.5 h-3.5" />
                  <span>تغيير الرتبة والصلاحيات</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => handleOpenToggleStatus(u)}
                  disabled={!isSuperAdmin}
                  className="gap-2 cursor-pointer"
                >
                  {u.isActive ? (
                    <>
                      <UserX className="w-3.5 h-3.5" />
                      <span>تجميد حساب الموظف</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>إعادة تنشيط الحساب</span>
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => handleDeleteStaff(u)}
                  disabled={!isSuperAdmin}
                  className="gap-2 cursor-pointer text-destructive focus:text-destructive"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>إزالة من فريق الدعم</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="فريق الدعم والموظفين (Support Staff)"
        subtitle="تنظيم موظفي الدعم الفني، مشرفي العمليات، ومسؤولي النظام، وتعيين المهام والأدوار والصلاحيات الإدارية."
        actions={
          <Button
            onClick={() => {
              setStaffForm({
                fullName: "",
                username: "",
                email: "",
                phone: "+963 ",
                whatsappNumber: "+963 ",
                role: "support",
                entityName: "فريق الدعم الفني - وردية الصباح",
                city: "دير الزور",
              });
              setIsAddStaffOpen(true);
            }}
            size="sm"
            className="gap-2 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة موظف دعم جديد</span>
          </Button>
        }
      />


      <DataTable
        columns={columns}
        data={filteredUsers}
        searchPlaceholder="بحث بالاسم أو الهاتف أو اسم المستخدم..."
        emptyTitle="لا يوجد موظفو دعم مطابقون"
        emptyDescription="لم يتم العثور على أي موظف دعم يطابق معايير البحث أو التصفية الحالية."
        onRowClick={setDetailsUser}
        getRowLabel={(u) => `عرض تفاصيل الموظف ${u.fullName}`}
        toolbarExtra={
          <>
            <FilterBar
              value={roleFilter}
              onChange={(val) => setRoleFilter(val as "all" | "support" | "admin")}
              options={[
                { id: "all", label: "الكل", count: supportUsers.length },
                { id: "support", label: "فريق الدعم", count: supportCount },
                { id: "admin", label: "مشرفو النظام", count: adminCount },
              ]}
            />
            <FilterBar
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as "all" | "active" | "suspended")}
              options={[
                { id: "all", label: "الكل", count: supportUsers.length },
                { id: "active", label: "نشط", count: activeCount },
                { id: "suspended", label: "مجمد", count: supportUsers.length - activeCount },
              ]}
            />
          </>
        }
      />

      {/* Staff details */}
      <Dialog open={detailsUser !== null} onOpenChange={(open) => !open && setDetailsUser(null)}>
        <DialogContent className="sm:max-w-md text-start">
          {detailsUser && (
            <>
              <DialogHeader>
                <DialogTitle>{detailsUser.fullName}</DialogTitle>
                <DialogDescription dir="ltr" className="text-start">
                  @{detailsUser.username}
                </DialogDescription>
              </DialogHeader>
              <div className="text-sm">
                {[
                  ["الدور", ROLE_LABELS[detailsUser.role]?.label ?? "—"],
                  ["القسم والوردية", detailsUser.entityName || "فريق الدعم الفني العام"],
                  ["الهاتف", <span dir="ltr" key="p">{detailsUser.phone}</span>],
                  ["البريد الإلكتروني", <span dir="ltr" key="e">{detailsUser.email}</span>],
                  ["المدينة", detailsUser.city || "دير الزور"],
                  ["الحالة", detailsUser.isActive ? "نشط" : "مجمد"],
                  ["تاريخ التعيين", formatDate(detailsUser.createdAt)],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="flex items-center justify-between gap-4 py-2 border-b border-border/60 last:border-0"
                  >
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium text-foreground text-end">{value}</span>
                  </div>
                ))}
              </div>
              <DialogFooter>
                <Button variant="outline" size="sm" onClick={() => setDetailsUser(null)}>
                  إغلاق
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={staffToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setStaffToDelete(null);
        }}
        title="إزالة الموظف"
        description={`ستتم إزالة الموظف "${staffToDelete?.fullName ?? ""}" من فريق الدعم.`}
        confirmLabel="إزالة"
        onConfirm={() => {
          if (staffToDelete) {
            deleteSupportStaff(staffToDelete.id, currentAdmin?.fullName || "مسؤول النظام");
            toast.success(`تمت إزالة الموظف "${staffToDelete.fullName}" بنجاح.`);
          }
          setStaffToDelete(null);
        }}
      />

      {/* Add Support Staff Dialog */}
      <Dialog open={isAddStaffOpen} onOpenChange={setIsAddStaffOpen}>
        <DialogContent className="sm:max-w-md text-start">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Headphones className="w-5 h-5 text-primary" />
              <span>إضافة موظف دعم جديد</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              أدخل بيانات موظف الدعم أو المشرف الجديد لإنشاء حسابه ومنحه صلاحيات الوصول.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAddStaff} className="space-y-3.5 py-2 text-xs">
            <div className="space-y-1">
              <Label className="text-xs">اسم الموظف بالكامل *</Label>
              <Input
                placeholder="مثال: أحمد عبد الله الكاديكي"
                value={staffForm.fullName}
                onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                required
                className="text-xs h-9 bg-white dark:bg-card border-border"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs">اسم المستخدم (Username) *</Label>
                <Input
                  placeholder="ahmed_support"
                  value={staffForm.username}
                  onChange={(e) => setStaffForm({ ...staffForm, username: e.target.value })}
                  dir="ltr"
                  required
                  className="text-xs h-9 font-mono bg-white dark:bg-card border-border"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">البريد الإلكتروني المهني *</Label>
                <Input
                  type="email"
                  placeholder="ahmed.k@nanbites.ly"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  dir="ltr"
                  required
                  className="text-xs h-9 bg-white dark:bg-card border-border"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <SyrianPhoneInput
                  label="رقم الهاتف (سوريا)"
                  value={staffForm.phone}
                  onChange={(fullPhone) => setStaffForm({ ...staffForm, phone: fullPhone })}
                  placeholder="9X XXX XXXX"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">الرتبة والصلاحيات *</Label>
                <Select
                  value={staffForm.role}
                  onValueChange={(val) => setStaffForm({ ...staffForm, role: val as "support" | "admin" })}
                >
                  <SelectTrigger className="text-xs h-9 bg-white dark:bg-card border-border">
                    <SelectValue placeholder="اختر الرتبة" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="support" className="text-xs">
                      فريق الدعم (Support Specialist)
                    </SelectItem>
                    <SelectItem value="admin" className="text-xs">
                      مدير النظام (System Admin)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">القسم / الوردية والمسؤولية *</Label>
              <Input
                placeholder="مثال: فريق الدعم الفني - وردية الصباح / متابعة الشكاوى"
                value={staffForm.entityName}
                onChange={(e) => setStaffForm({ ...staffForm, entityName: e.target.value })}
                required
                className="text-xs h-9 bg-white dark:bg-card border-border"
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsAddStaffOpen(false)}>
                إلغاء
              </Button>
              <Button type="submit" size="sm">
                حفظ وإضافة الموظف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modals Container */}
      <ChangeRoleModal
        isOpen={isRoleModalOpen}
        onClose={() => setIsRoleModalOpen(false)}
        userToChange={selectedUser}
      />

      <ToggleUserStatusModal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        userToToggle={selectedUser}
      />
    </div>
  );
};
