import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  MapPin,
  ShoppingBag,
  BadgeCheck,
  Ban,
  CheckCircle2,
  MoreVertical,
  Edit2,
  Trash2,
  UserCheck,
  Star,
  DollarSign,
  FileText,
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
import { useMockStore } from "../services/mock/mockStore";
import { useAuthStore } from "../store/authStore";
import { formatDate } from "../lib/utils";
import type { ClientRecord } from "../types";

export const ClientsPage: React.FC = () => {
  const { clients, addClient, updateClient, deleteClient, toggleClientActive } = useMockStore();
  const { user: currentAdmin } = useAuthStore();

  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "blocked" | "vip">("all");
  const [clientToDelete, setClientToDelete] = useState<ClientRecord | null>(null);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<ClientRecord | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    city: "دير الزور",
    address: "",
    isVip: false,
    notes: "",
  });

  const filteredClients = useMemo(
    () =>
      clients.filter((c) => {
        if (statusFilter === "active") return c.isActive;
        if (statusFilter === "blocked") return !c.isActive;
        if (statusFilter === "vip") return Boolean(c.isVip);
        return true;
      }),
    [clients, statusFilter],
  );

  const activeCount = clients.filter((c) => c.isActive).length;
  const vipCount = clients.filter((c) => c.isVip).length;

  const handleOpenAddModal = () => {
    setFormData({
      fullName: "",
      phone: "+963 ",
      email: "",
      city: "دير الزور",
      address: "",
      isVip: false,
      notes: "",
    });
    setIsAddModalOpen(true);
  };

  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim()) {
      toast.error("يرجى إدخال اسم العميل الرباعي أو الثلاثي.");
      return;
    }
    if (!formData.phone.trim() || formData.phone.length < 8) {
      toast.error("يرجى إدخال رقم هاتف صحيح.");
      return;
    }

    addClient(
      {
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim() || `${Date.now()}@customer.ly`,
        city: formData.city.trim() || "دير الزور",
        address: formData.address.trim() || "دير الزور - العنوان الرئيسي",
        isActive: true,
        isVip: formData.isVip,
        notes: formData.notes.trim() || undefined,
        avatarUrl: `https://images.unsplash.com/photo-${1500000000000 + (clients.length % 5) * 1000}?w=150&auto=format&fit=crop&q=80`,
      },
      currentAdmin?.fullName || "مسؤول النظام"
    );

    toast.success(`تمت إضافة العميل "${formData.fullName}" بنجاح.`);
    setIsAddModalOpen(false);
  };

  const handleOpenEditModal = (client: ClientRecord) => {
    setSelectedClient(client);
    setFormData({
      fullName: client.fullName,
      phone: client.phone,
      email: client.email,
      city: client.city,
      address: client.address,
      isVip: client.isVip ?? false,
      notes: client.notes || "",
    });
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;

    updateClient(
      selectedClient.id,
      {
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        city: formData.city.trim(),
        address: formData.address.trim(),
        isVip: formData.isVip,
        notes: formData.notes.trim(),
      },
      currentAdmin?.fullName || "مسؤول النظام"
    );

    toast.success(`تم تحديث بيانات العميل "${formData.fullName}" بنجاح.`);
    setIsEditModalOpen(false);
  };

  const handleDeleteClient = (client: ClientRecord) => {
    setClientToDelete(client);
  };

  const openDetails = (client: ClientRecord) => {
    setSelectedClient(client);
    setIsDetailsModalOpen(true);
  };

  const handleToggleStatus = (client: ClientRecord) => {
    toggleClientActive(client.id, currentAdmin?.fullName || "مسؤول النظام");
    toast.success(
      client.isActive
        ? `تم حظر العميل "${client.fullName}" إدارياً.`
        : `تم إلغاء حظر العميل "${client.fullName}" وتنشيط حسابه.`
    );
  };

  const columns: ColumnDef<ClientRecord>[] = [
    {
      id: "client",
      header: "العميل",
      enableSorting: false,
      accessorFn: (c) => [c.fullName, c.phone, c.email, c.address, c.city].join(" "),
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-2">
          <span className="font-medium text-foreground">{row.original.fullName}</span>
          {row.original.isVip && (
            <span className="text-xs font-medium text-muted-foreground border border-border rounded px-1.5">
              VIP
            </span>
          )}
        </span>
      ),
    },
    {
      id: "phone",
      header: "الهاتف",
      enableSorting: false,
      enableGlobalFilter: false,
      accessorFn: (c) => c.phone,
      cell: ({ row }) => <span dir="ltr">{row.original.phone}</span>,
    },
    {
      id: "orders",
      header: "الطلبات",
      enableGlobalFilter: false,
      meta: { align: "end" },
      accessorFn: (c) => c.totalOrders,
    },
    {
      id: "status",
      header: "الحالة",
      enableSorting: false,
      enableGlobalFilter: false,
      accessorFn: (c) => (c.isActive ? "نشط" : "محظور"),
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.isActive ? "active" : "suspended"}
          customLabel={row.original.isActive ? "نشط" : "محظور"}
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
        const c = row.original;
        return (
          <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0 cursor-pointer" aria-label="خيارات العميل">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="text-xs w-44">
                <DropdownMenuLabel>خيارات العميل</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => openDetails(c)} className="gap-2 cursor-pointer">
                  <FileText className="w-3.5 h-3.5 text-primary" />
                  <span>عرض الملف الكامل</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleOpenEditModal(c)} className="gap-2 cursor-pointer">
                  <Edit2 className="w-3.5 h-3.5 text-primary" />
                  <span>تعديل بيانات العميل</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleToggleStatus(c)} className="gap-2 cursor-pointer">
                  {c.isActive ? (
                    <>
                      <Ban className="w-3.5 h-3.5" />
                      <span>حظر العميل</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>إلغاء الحظر</span>
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => handleDeleteClient(c)}
                  className="gap-2 cursor-pointer text-destructive focus:text-destructive"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف العميل</span>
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
        title="إدارة العملاء (Clients)"
        subtitle="متابعة قاعدة بيانات عملاء المنصة، سجل الطلبات، أرقام التواصل، وعناوين التوصيل وحالة الحسابات."
        actions={
          <Button onClick={handleOpenAddModal} size="sm" className="gap-2 shadow-xs">
            <Plus className="w-4 h-4" />
            <span>إضافة عميل جديد</span>
          </Button>
        }
      />


      <DataTable
        columns={columns}
        data={filteredClients}
        searchPlaceholder="بحث بالاسم أو الهاتف أو العنوان..."
        emptyTitle="لم يتم العثور على أي عملاء"
        emptyDescription="لا توجد حسابات عملاء تطابق كلمة البحث أو التصنيف المحدد."
        onRowClick={openDetails}
        getRowLabel={(c) => `عرض ملف العميل ${c.fullName}`}
        initialPageSize={10}
        toolbarExtra={
          <FilterBar
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as "all" | "active" | "blocked" | "vip")}
            options={[
              { id: "all", label: "الكل", count: clients.length },
              { id: "active", label: "نشط", count: activeCount },
              { id: "vip", label: "VIP", count: vipCount },
              { id: "blocked", label: "محظور", count: clients.length - activeCount },
            ]}
          />
        }
      />

      <ConfirmDialog
        open={clientToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setClientToDelete(null);
        }}
        title="حذف العميل"
        description={`سيُحذف العميل "${clientToDelete?.fullName ?? ""}" نهائياً من سجلات المنصة. لا يمكن التراجع عن هذا الإجراء.`}
        confirmLabel="حذف"
        onConfirm={() => {
          if (clientToDelete) {
            deleteClient(clientToDelete.id, currentAdmin?.fullName || "مسؤول النظام");
            toast.success(`تم حذف العميل "${clientToDelete.fullName}".`);
          }
          setClientToDelete(null);
        }}
      />

      {/* Add Client Dialog */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="sm:max-w-md text-start">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Users className="w-5 h-5 text-primary" />
              <span>إضافة عميل جديد للمنصة</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              أدخل بيانات العميل الأساسية وعنوان التوصيل المفضل لتسجيله في المنصة.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAdd} className="space-y-3.5 py-2 text-xs">
            <div className="space-y-1">
              <Label className="text-xs">اسم العميل بالكامل *</Label>
              <Input
                placeholder="مثال: عبد السلام الفرجاني"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                required
                className="text-xs h-9 bg-white dark:bg-card border-border"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <SyrianPhoneInput
                  label="رقم الهاتف (سوريا)"
                  value={formData.phone}
                  onChange={(fullPhone) => setFormData({ ...formData, phone: fullPhone })}
                  placeholder="9X XXX XXXX"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">البريد الإلكتروني (اختياري)</Label>
                <Input
                  type="email"
                  placeholder="name@email.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  dir="ltr"
                  className="text-xs h-9 bg-white dark:bg-card border-border"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1 col-span-1">
                <Label className="text-xs">المدينة *</Label>
                <Input
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="text-xs h-9 bg-white dark:bg-card border-border"
                />
              </div>

              <div className="space-y-1 col-span-2">
                <Label className="text-xs">العنوان بالتفصيل *</Label>
                <Input
                  placeholder="مثال: بن عاشور - بجانب صيدلية النور"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  required
                  className="text-xs h-9 bg-white dark:bg-card border-border"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">ملاحظات العميل والتوصيل (اختياري)</Label>
              <Input
                placeholder="مثال: التوصيل دائماً عبر الاتصال قبل الوصول بـ 5 دقائق"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="text-xs h-9 bg-white dark:bg-card border-border"
              />
            </div>

            <label className="flex items-center gap-2 p-2.5 rounded-lg border border-border bg-muted/20 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isVip}
                onChange={(e) => setFormData({ ...formData, isVip: e.target.checked })}
                className="rounded text-primary focus:ring-primary h-4 w-4"
              />
              <div className="text-xs">
                <span className="font-semibold text-foreground">تمييز كعميل VIP</span>
                <p className="text-[11px] text-muted-foreground">يمنح العميل أولوية في التوصيل والعروض الحصرية</p>
              </div>
            </label>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsAddModalOpen(false)}>
                إلغاء
              </Button>
              <Button type="submit" size="sm">
                حفظ العميل
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Client Dialog */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="sm:max-w-md text-start">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Edit2 className="w-5 h-5 text-primary" />
              <span>تعديل بيانات العميل</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              تحديث بيانات الاتصال أو عنوان التوصيل للعميل {selectedClient?.fullName}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="space-y-3.5 py-2 text-xs">
            <div className="space-y-1">
              <Label className="text-xs">اسم العميل *</Label>
              <Input
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                required
                className="text-xs h-9 bg-white dark:bg-card border-border"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <SyrianPhoneInput
                  label="رقم الهاتف (سوريا)"
                  value={formData.phone}
                  onChange={(fullPhone) => setFormData({ ...formData, phone: fullPhone })}
                  placeholder="9X XXX XXXX"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">البريد الإلكتروني</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  dir="ltr"
                  className="text-xs h-9 bg-white dark:bg-card border-border"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1 col-span-1">
                <Label className="text-xs">المدينة</Label>
                <Input
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="text-xs h-9 bg-white dark:bg-card border-border"
                />
              </div>

              <div className="space-y-1 col-span-2">
                <Label className="text-xs">العنوان</Label>
                <Input
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  required
                  className="text-xs h-9 bg-white dark:bg-card border-border"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">الملاحظات</Label>
              <Input
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="text-xs h-9 bg-white dark:bg-card border-border"
              />
            </div>

            <label className="flex items-center gap-2 p-2.5 rounded-lg border border-border bg-muted/20 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isVip}
                onChange={(e) => setFormData({ ...formData, isVip: e.target.checked })}
                className="rounded text-primary focus:ring-primary h-4 w-4"
              />
              <div className="text-xs">
                <span className="font-semibold text-foreground">عميل VIP متميز</span>
              </div>
            </label>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsEditModalOpen(false)}>
                إلغاء
              </Button>
              <Button type="submit" size="sm">
                حفظ التعديلات
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Full Details Dialog */}
      {selectedClient && (
        <Dialog open={isDetailsModalOpen} onOpenChange={setIsDetailsModalOpen}>
          <DialogContent className="sm:max-w-md text-start">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <BadgeCheck className="w-5 h-5 text-primary" />
                <span>ملف العميل: {selectedClient.fullName}</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                كافة البيانات وسجل الطلبات المسجل للعميل.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card">
                <img
                  src={selectedClient.avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"}
                  alt={selectedClient.fullName}
                  className="w-12 h-12 rounded-full object-cover border border-border"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-foreground">{selectedClient.fullName}</span>
                    {selectedClient.isVip && (
                      <span className="text-[10px] font-semibold text-amber-600 border border-amber-500/30 px-1.5 py-0.2 rounded-full">
                        VIP
                      </span>
                    )}
                  </div>
                  <span className="text-muted-foreground font-mono text-[11px]">{selectedClient.email}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-3 rounded-lg border border-border bg-muted/20">
                  <span className="text-muted-foreground text-[11px] block">رقم الهاتف</span>
                  <span className="font-mono font-semibold" dir="ltr">{selectedClient.phone}</span>
                </div>
                <div className="p-3 rounded-lg border border-border bg-muted/20">
                  <span className="text-muted-foreground text-[11px] block">المدينة والمنطقة</span>
                  <span className="font-semibold">{selectedClient.city}</span>
                </div>
                <div className="p-3 rounded-lg border border-border bg-muted/20">
                  <span className="text-muted-foreground text-[11px] block">إجمالي الطلبات</span>
                  <span className="font-mono font-bold text-base text-primary">{selectedClient.totalOrders} طلب</span>
                </div>
                <div className="p-3 rounded-lg border border-border bg-muted/20">
                  <span className="text-muted-foreground text-[11px] block">إجمالي الإنفاق</span>
                  <span className="font-mono font-bold text-base text-foreground">{selectedClient.totalSpent.toFixed(2)} ل.س</span>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-border bg-card space-y-1">
                <span className="text-muted-foreground text-[11px] block font-medium">العنوان المسجل</span>
                <p className="text-foreground font-medium">{selectedClient.address}</p>
                {selectedClient.notes && (
                  <p className="text-muted-foreground text-[11px] pt-1 border-t border-border mt-1">
                    ملاحظات: {selectedClient.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
                <span>تاريخ التسجيل: {formatDate(selectedClient.registeredAt)}</span>
                {selectedClient.lastOrderAt && <span>آخر طلب: {formatDate(selectedClient.lastOrderAt)}</span>}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" size="sm" onClick={() => setIsDetailsModalOpen(false)}>
                إغلاق
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
