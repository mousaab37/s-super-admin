import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  Filter,
  Eye,
  FileText,
  Clock,
  ArrowRightLeft,
  CheckCircle2,
  XCircle,
  Percent,
  UserCog,
  Settings,
  Store,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { FilterBar } from "../components/shared/FilterBar";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card } from "../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../components/ui/dialog";
import { RoleGuard } from "../routes/RoleGuard";
import { useMockStore } from "../services/mock/mockStore";
import { formatDate } from "../lib/utils";
import type { AuditLogItem } from "../types";

const ENTITY_LABELS: Record<string, string> = {
  restaurant: "مطعم",
  profile: "مستخدم",
  driver_ledger: "عهدة",
  system_settings: "إعدادات",
};

function entityLabel(log: AuditLogItem): string {
  const type = ENTITY_LABELS[log.entityType] ?? log.entityType;
  const id = String(log.entityId ?? "");
  return id ? `${type} #${id.slice(-4)}` : type;
}

export const AuditLogsPage: React.FC = () => {
  const { auditLogs } = useMockStore();

  const [entityFilter, setEntityFilter] = useState<string>("all");

  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const filteredLogs = useMemo(
    () =>
      auditLogs.filter((log) => entityFilter === "all" || log.entityType === entityFilter),
    [auditLogs, entityFilter],
  );

  const handleOpenDetail = (log: AuditLogItem) => {
    setSelectedLog(log);
    setIsDetailOpen(true);
  };

  const columns: ColumnDef<AuditLogItem>[] = [
    {
      id: "date",
      header: "التاريخ",
      enableGlobalFilter: false,
      accessorFn: (log) => log.createdAt,
      cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.createdAt)}</span>,
    },
    {
      id: "actor",
      header: "المنفّذ",
      enableSorting: false,
      accessorFn: (log) => [log.actorName, log.action, log.reason, log.entityId].filter(Boolean).join(" "),
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.actorName}</span>,
    },
    {
      id: "action",
      header: "الإجراء",
      enableSorting: false,
      enableGlobalFilter: false,
      accessorFn: (log) => log.action,
      cell: ({ row }) => <span className="text-sm">{row.original.action}</span>,
    },
    {
      id: "entity",
      header: "الكيان",
      enableSorting: false,
      enableGlobalFilter: false,
      accessorFn: (log) => entityLabel(log),
    },
  ];

  return (
    <RoleGuard
      fallbackTitle="سجل التدقيق والرقابة مقيد بالصلاحيات"
      fallbackMessage="سجل التدقيق الإداري غير القابل للتعديل مخصص لمدراء النظام لمراقبة العمليات الحساسة، التراخيص، وتعديلات العمولات. لا تملك صلاحية الوصول."
    >
      <div className="space-y-6">
        {/* Top Header */}
        <PageHeader
          title="سجل الرقابة والتدقيق الإداري (Audit Log)"
          subtitle="سجل تدقيق غير قابل للتعديل (Immutable) لتوثيق كافة القرارات الإدارية، تعديلات العمولات، واعتمادات الحسابات مع الأسباب الرسمية."
          actions={
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground font-mono">
                {auditLogs.length} حركة إدارية مسجلة
              </span>
            </div>
          }
        />

        <DataTable
          columns={columns}
          data={filteredLogs}
          searchPlaceholder="بحث بالمنفّذ أو الإجراء أو السبب..."
          emptyTitle="لا توجد سجلات مطابقة للبحث أو التصفية الحالية."
          onRowClick={handleOpenDetail}
          getRowLabel={(log) => `عرض تفاصيل السجل: ${log.action}`}
          toolbarExtra={
            <FilterBar
              value={entityFilter}
              onChange={setEntityFilter}
              options={[
                { id: "all", label: "الكل", count: auditLogs.length },
                { id: "restaurant", label: "المطاعم" },
                { id: "profile", label: "المستخدمين" },
                { id: "driver_ledger", label: "العهدة المالية" },
                { id: "system_settings", label: "إعدادات النظام" },
              ]}
            />
          }
        />

        {/* JSON Diff & Inspection Modal */}
        <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
          <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold">
                    تفاصيل السجل الرقابي والفروقات (Audit Inspection)
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    المعرف: <code className="font-mono">{selectedLog?.id}</code>
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {selectedLog && (
              <div className="space-y-4 pt-2 text-xs">
                {/* Meta details */}
                <div className="p-3 rounded-lg border bg-muted/20 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">المنفذ (Actor):</span>
                    <span className="font-semibold text-foreground">{selectedLog.actorName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">نوع الإجراء:</span>
                    <code className="font-mono font-bold text-primary">{selectedLog.action}</code>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">تاريخ ووقت التنفيذ:</span>
                    <span className="font-mono text-muted-foreground">{formatDate(selectedLog.createdAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">الكيان المستهدف:</span>
                    <span className="font-mono">{selectedLog.entityType} ({selectedLog.entityId})</span>
                  </div>
                </div>

                {/* Mandatory reason */}
                <div className="space-y-1">
                  <span className="font-semibold text-foreground block">
                    السبب الرسمي المسجل للقرار:
                  </span>
                  <div className="p-2.5 rounded-lg border bg-background text-foreground leading-relaxed">
                    {selectedLog.reason || "لم يتم إدخال سبب"}
                  </div>
                </div>

                {/* JSON Diffs: Before vs After */}
                <div className="space-y-2">
                  <span className="font-semibold text-foreground block">
                    مقارنة البيانات (Before vs After Diff):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Before Data */}
                    <div className="space-y-1">
                      <span className="text-[11px] text-muted-foreground font-semibold">
                        الحالة السابقة (before_data):
                      </span>
                      <pre
                        className="p-3 rounded-lg border bg-rose-50/30 dark:bg-rose-950/20 text-[11px] font-mono overflow-x-auto text-rose-900 dark:text-rose-200"
                        dir="ltr"
                      >
                        {selectedLog.beforeData
                          ? JSON.stringify(selectedLog.beforeData, null, 2)
                          : "null (سجل جديد)"}
                      </pre>
                    </div>

                    {/* After Data */}
                    <div className="space-y-1">
                      <span className="text-[11px] text-muted-foreground font-semibold">
                        الحالة المعدلة (after_data):
                      </span>
                      <pre
                        className="p-3 rounded-lg border bg-emerald-50/30 dark:bg-emerald-950/20 text-[11px] font-mono overflow-x-auto text-emerald-900 dark:text-emerald-200"
                        dir="ltr"
                      >
                        {selectedLog.afterData
                          ? JSON.stringify(selectedLog.afterData, null, 2)
                          : "null (تم الحذف)"}
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </RoleGuard>
  );
};
