import React, { useEffect, useState } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { Link, useSearchParams } from "react-router-dom";
import { Bike, Inbox, RefreshCw, Send, Store, User } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "../components/shared/PageHeader";
import { MetricCard } from "../components/shared/MetricCard";
import { DataTable } from "../components/shared/DataTable";
import { ErrorState } from "../components/shared/EmptyState";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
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
  useReplyTicket,
  useSetTicketStatus,
  useTicketMessages,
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

const SenderBadge: React.FC<{ type: string }> = ({ type }) => {
  const Icon = type === "driver" ? Bike : type === "restaurant" ? Store : User;
  return (
    <Badge variant="secondary" className="gap-1 text-xs">
      <Icon className="w-3 h-3" />
      {ticketSenderLabel(type)}
    </Badge>
  );
};

const senderLabel = (t: SupportTicket) => t.sender_name || t.sender_phone || "—";

const TicketSheet: React.FC<{
  ticket: SupportTicket | null;
  onClose: () => void;
}> = ({ ticket, onClose }) => {
  const canManage = useCan("complaints.manage");
  const canAudit = useCan("audit.view");
  const messages = useTicketMessages(ticket?.id ?? null);
  const reply = useReplyTicket();
  const setStatus = useSetTicketStatus();
  const [text, setText] = useState("");

  useEffect(() => {
    setText("");
  }, [ticket?.id]);

  const sendReply = () => {
    if (!ticket) return;
    const body = text.trim();
    if (!body) {
      toast.error("اكتب الرد");
      return;
    }
    reply.mutate(
      { id: ticket.id, body },
      {
        onSuccess: () => {
          setText("");
          toast.success("أُرسل الرد وأُشعر المرسل");
        },
        onError: (e) => toast.error(e.message),
      }
    );
  };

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
                <span className="font-mono" dir="ltr">#{ticket.ticket_number}</span>
                <StatusBadge status={ticket.status} />
              </SheetTitle>
              <SheetDescription>{ticket.subject}</SheetDescription>
            </SheetHeader>

            <div className="grid grid-cols-2 gap-3 text-xs rounded-lg border border-border p-3">
              <div className="space-y-1">
                <p className="text-muted-foreground">المرسل</p>
                <p className="font-semibold">{senderLabel(ticket)}</p>
                <SenderBadge type={ticket.sender_type} />
                {ticket.sender_phone && (
                  <p className="font-mono text-muted-foreground" dir="ltr">{ticket.sender_phone}</p>
                )}
                {ticket.restaurant_name && <p className="text-muted-foreground">{ticket.restaurant_name}</p>}
              </div>
              <div className="space-y-1">
                <p className="text-muted-foreground">النوع</p>
                <p className="font-semibold">{ticketCategoryLabel(ticket.category)}</p>
                <p className="text-muted-foreground">التاريخ</p>
                <p className="font-mono">{formatDate(ticket.created_at)}</p>
              </div>
              {ticket.related_order_number != null && (
                <div className="space-y-1">
                  <p className="text-muted-foreground">الطلب المرتبط</p>
                  {canAudit ? (
                    <Link
                      to={`/logs/order?order=${encodeURIComponent(String(ticket.related_order_number))}`}
                      className="font-mono text-primary hover:underline"
                      dir="ltr"
                    >
                      #{ticket.related_order_number}
                    </Link>
                  ) : (
                    <span className="font-mono" dir="ltr">#{ticket.related_order_number}</span>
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

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">المحادثة</h3>
              <div className="rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-wrap break-words">
                {ticket.body}
              </div>
              {messages.isLoading && <p className="text-xs text-muted-foreground">جارٍ تحميل الردود...</p>}
              {messages.isError && (
                <ErrorState
                  title="تعذّر تحميل المحادثة"
                  description={messages.error instanceof Error ? messages.error.message : undefined}
                  retryLabel="إعادة المحاولة"
                  onRetry={() => messages.refetch()}
                />
              )}
              {(messages.data ?? []).map((m) => (
                <div key={m.id} className={cn("flex", m.is_staff ? "justify-end" : "justify-start")}>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-lg p-3 text-sm space-y-1",
                      m.is_staff ? "bg-primary/10 border border-primary/20" : "bg-muted/50"
                    )}
                  >
                    <p className="text-xs font-semibold text-muted-foreground">
                      {m.authorName || (m.is_staff ? "الدعم" : "المرسل")}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">{formatDate(m.created_at)}</p>
                  </div>
                </div>
              ))}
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
                {ticket.status === "closed" && (
                  <p className="text-xs text-warning">التذكرة مغلقة. الرد سيعيدها إلى «تم الرد».</p>
                )}
                <Textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="اكتب ردّك هنا"
                  rows={4}
                  disabled={reply.isPending}
                />
                <Button onClick={sendReply} disabled={reply.isPending || !text.trim()} className="gap-1.5">
                  <Send className="w-4 h-4" />
                  إرسال الرد
                </Button>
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
        <span className="font-mono text-xs font-bold" dir="ltr">#{row.original.ticket_number}</span>
      ),
    },
    {
      id: "sender",
      header: "المرسل",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-xs">{senderLabel(row.original)}</span>
            <SenderBadge type={row.original.sender_type} />
          </div>
          {row.original.sender_phone && (
            <p className="font-mono text-xs text-muted-foreground" dir="ltr">{row.original.sender_phone}</p>
          )}
          {row.original.restaurant_name && (
            <p className="text-xs text-muted-foreground">{row.original.restaurant_name}</p>
          )}
        </div>
      ),
    },
    {
      id: "category",
      header: "النوع",
      enableSorting: false,
      cell: ({ row }) => <span className="text-xs">{ticketCategoryLabel(row.original.category)}</span>,
    },
    {
      id: "subject",
      header: "العنوان",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="max-w-[280px] space-y-0.5">
          <p className="text-xs font-semibold truncate">{row.original.subject}</p>
          <p className="text-xs text-muted-foreground line-clamp-1 break-words">{row.original.body}</p>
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
      id: "messages",
      header: "الردود",
      enableSorting: false,
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.message_count}</span>,
    },
    {
      id: "last",
      header: "آخر نشاط",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-muted-foreground font-mono text-xs whitespace-nowrap">
          {formatDate(row.original.last_message_at ?? row.original.created_at)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="الدعم والتذاكر"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void refetch();
              void newCount.refetch();
            }}
            disabled={isFetching}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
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
            placeholder="عنوان، اسم، هاتف، رقم تذكرة"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard title="جديدة" value={newCount.data ?? 0} icon={Inbox} />
          </div>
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
            emptyDescription="لا نتائج مطابقة للفلاتر الحالية."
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
