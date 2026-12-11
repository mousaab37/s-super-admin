import React, { useEffect, useState } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { Link, useSearchParams } from "react-router-dom";
import { MessageCircle, Phone, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { ErrorState } from "../components/shared/EmptyState";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "../components/ui/sheet";
import {
  DateRangeFilter,
  LOG_PAGE_SIZE,
  LogPager,
  isDateOnly,
  toIsoRange,
} from "../features/audit/components/LogFilters";
import type { SupportTicket } from "../features/support/api/supportApi";
import {
  useNewTicketsCount,
  useSetTicketStatus,
  useTickets,
} from "../features/support/hooks/useSupport";
import {
  TICKET_SENDERS,
  TICKET_STATUSES,
  TICKET_STATUS_CLASSES,
  ticketCategoryLabel,
  ticketSenderLabel,
  ticketStatusLabel,
  type TicketStatus,
} from "../features/support/labels";
import { useCan } from "../lib/roles";
import { cn, formatDate } from "../lib/utils";

const ALL = "all";

const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <Badge variant="outline" className={cn("text-xs", TICKET_STATUS_CLASSES[status as TicketStatus])}>
    {ticketStatusLabel(status)}
  </Badge>
);

const SenderBadge: React.FC<{ type: string }> = ({ type }) => (
  <span className="text-xs text-muted-foreground">{ticketSenderLabel(type)}</span>
);

const senderLabel = (t: SupportTicket) => t.sender_name || t.sender_phone || "—";

// wa.me needs international digits only; a local 09… number becomes 9639…
const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "963")}`;

const TicketSheet: React.FC<{
  ticket: SupportTicket | null;
  onClose: () => void;
}> = ({ ticket, onClose }) => {
  const canManage = useCan("complaints.manage");
  const canAudit = useCan("audit.view");
  const setStatus = useSetTicketStatus();

  const changeStatus = (status: TicketStatus) => {
    if (!ticket) return;
    setStatus.mutate(
      { id: ticket.id, status },
      {
        onSuccess: () => toast.success("تم تغيير الحالة"),
        onError: (e) => toast.error(e.message),
      }
    );
  };

  return (
    <Sheet open={Boolean(ticket)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="end" className="w-full sm:max-w-xl overflow-y-auto">
        {ticket && (
          <div className="space-y-4">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <span className="tabular-nums" dir="ltr">#{ticket.ticket_number}</span>
                <StatusBadge status={ticket.status} />
              </SheetTitle>
              <SheetDescription>
                {ticketCategoryLabel(ticket.category)} · {formatDate(ticket.created_at)}
              </SheetDescription>
            </SheetHeader>

            {ticket.contact_phone && (
              <div className="rounded-lg border border-border p-4 space-y-3">
                <p className="text-xs text-muted-foreground">رقم التواصل</p>
                <bdi dir="ltr" className="block text-xl font-bold tabular-nums">{ticket.contact_phone}</bdi>
                <div className="flex gap-2">
                  <Button asChild size="sm" className="gap-1.5">
                    <a href={`tel:${ticket.contact_phone}`}>
                      <Phone className="w-4 h-4" />
                      اتصال
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="gap-1.5">
                    <a href={waLink(ticket.contact_phone)} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="w-4 h-4" />
                      واتساب
                    </a>
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {ticket.subject && <h3 className="text-sm font-semibold">{ticket.subject}</h3>}
              <div className="rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-wrap break-words">
                {ticket.body}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs rounded-lg border border-border p-3">
              <div className="space-y-1">
                <p className="text-muted-foreground">المرسل</p>
                <p className="font-semibold">{ticket.sender_name || "—"}</p>
                <SenderBadge type={ticket.sender_type} />
                {ticket.restaurant_name && <p className="text-muted-foreground">{ticket.restaurant_name}</p>}
              </div>
              <div className="space-y-1">
                <p className="text-muted-foreground">رقم الحساب</p>
                {ticket.sender_phone ? (
                  <bdi dir="ltr" className="block font-semibold tabular-nums">{ticket.sender_phone}</bdi>
                ) : (
                  <p>—</p>
                )}
              </div>
              {ticket.related_order_number != null && (
                <div className="space-y-1">
                  <p className="text-muted-foreground">الطلب المرتبط</p>
                  {canAudit ? (
                    <Link
                      to={`/logs/order?order=${encodeURIComponent(String(ticket.related_order_number))}`}
                      className="tabular-nums text-primary hover:underline"
                      dir="ltr"
                    >
                      #{ticket.related_order_number}
                    </Link>
                  ) : (
                    <span className="tabular-nums" dir="ltr">#{ticket.related_order_number}</span>
                  )}
                </div>
              )}
              {ticket.reported_restaurant_name && (
                <div className="space-y-1">
                  <p className="text-muted-foreground">المطعم المبلَّغ عنه</p>
                  <Link
                    to={`/restaurants?search=${encodeURIComponent(ticket.reported_restaurant_name)}`}
                    className="text-primary hover:underline"
                  >
                    {ticket.reported_restaurant_name}
                  </Link>
                </div>
              )}
            </div>

            {canManage && (
              <div className="space-y-3 border-t border-border pt-3">
                <div className="space-y-1">
                  <Label className="text-xs">الحالة</Label>
                  <Select
                    value={ticket.status}
                    onValueChange={(v) => changeStatus(v as TicketStatus)}
                    disabled={setStatus.isPending}
                  >
                    <SelectTrigger className="w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TICKET_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {ticketStatusLabel(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

export const SupportTicketsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const statusParam = searchParams.get("status") ?? "";
  const status = (TICKET_STATUSES as string[]).includes(statusParam) ? statusParam : "";
  const senderParam = searchParams.get("sender") ?? "";
  const sender = (TICKET_SENDERS as string[]).includes(senderParam) ? senderParam : "";
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  const from = isDateOnly(fromParam) ? fromParam : "";
  const to = isDateOnly(toParam) ? toParam : "";
  const q = searchParams.get("q") ?? "";
  const pageParam = Number(searchParams.get("page") ?? "0");
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 0;

  const [searchInput, setSearchInput] = useState(q);
  const [selected, setSelected] = useState<SupportTicket | null>(null);

  const update = (patch: Record<string, string | undefined>, keepPage = false) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!keepPage && !("page" in patch)) next.delete("page");
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    if (searchInput.trim() === q) return;
    const t = setTimeout(() => update({ q: searchInput.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const ticketsQuery = useTickets({
    status,
    sender,
    ...toIsoRange(from, to),
    search: q,
    page,
    pageSize: LOG_PAGE_SIZE,
  });
  const newCount = useNewTicketsCount();
  const { data, isLoading, isError, error, refetch, isFetching } = ticketsQuery;
  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;

  // keep the open sheet in sync with the refetched list
  const current = selected ? rows.find((r) => r.id === selected.id) ?? selected : null;

  const columns: ColumnDef<SupportTicket>[] = [
    {
      id: "number",
      header: "رقم التذكرة",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm tabular-nums text-muted-foreground" dir="ltr">#{row.original.ticket_number}</span>
      ),
    },
    {
      id: "sender",
      header: "المرسل",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{senderLabel(row.original)}</p>
          <SenderBadge type={row.original.sender_type} />
        </div>
      ),
    },
    {
      id: "message",
      header: "الرسالة",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="max-w-[280px] space-y-0.5">
          <p className="font-medium truncate">{row.original.subject || row.original.body}</p>
          <p className="text-xs text-muted-foreground">{ticketCategoryLabel(row.original.category)}</p>
        </div>
      ),
    },
    {
      id: "status",
      header: "الحالة",
      enableSorting: false,
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "date",
      header: "التاريخ",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-muted-foreground text-xs whitespace-nowrap">
          {formatDate(row.original.created_at)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="الدعم والتذاكر"
        badge={newCount.data ? <Badge>{newCount.data} جديدة</Badge> : undefined}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void refetch();
              void newCount.refetch();
            }}
            disabled={isFetching}
            className="gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <DateRangeFilter from={from} to={to} onChange={(p) => update(p)} />
        <div className="space-y-1">
          <Label className="text-xs">الحالة</Label>
          <Select value={status || ALL} onValueChange={(v) => update({ status: v === ALL ? "" : v })}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>الكل</SelectItem>
              {TICKET_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {ticketStatusLabel(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">نوع المرسل</Label>
          <Select value={sender || ALL} onValueChange={(v) => update({ sender: v === ALL ? "" : v })}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>الكل</SelectItem>
              {TICKET_SENDERS.map((s) => (
                <SelectItem key={s} value={s}>
                  {ticketSenderLabel(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">بحث</Label>
          <Input
            className="w-56"
            placeholder="نص، اسم، هاتف، رقم تذكرة"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
      </div>

      {isError ? (
        <ErrorState
          title="تعذّر تحميل التذاكر"
          description={error instanceof Error ? error.message : undefined}
          retryLabel="إعادة المحاولة"
          onRetry={() => refetch()}
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={rows}
            isLoading={isLoading}
            enableGlobalFilter={false}
            hidePagination
            initialPageSize={LOG_PAGE_SIZE}
            onRowClick={(t) => setSelected(t)}
            getRowLabel={(t) => `تذكرة #${t.ticket_number}`}
            emptyTitle="لا تذاكر"
          />
          <LogPager
            total={total}
            page={page}
            isFetching={isFetching}
            onPage={(p) => update({ page: p ? String(p) : "" }, true)}
          />
        </>
      )}

      <TicketSheet ticket={current} onClose={() => setSelected(null)} />
    </div>
  );
};
