import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CircleDot, Search, ShoppingBag, ShieldCheck, Store, Truck, UserRound, Workflow } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { EmptyState, ErrorState } from "../components/shared/EmptyState";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import { Card } from "../components/ui/card";
import { APP_LOCALE, cn, formatCurrency } from "../lib/utils";
import { useOrderTimeline } from "../features/audit/hooks/useAudit";
import { roleLabel, timelineReason, timelineSentence } from "../features/audit/actionLabels";
import type { TimelineEvent } from "../features/audit/types";
import { ORDER_STATUS_LABELS_AR } from "../features/orders/statusLabels";
import type { OrderStatus } from "../features/orders/types";

const KIND_STYLE: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string }> = {
  order: { icon: ShoppingBag, color: "bg-primary/10 text-primary" },
  status: { icon: Workflow, color: "bg-blue-500/10 text-blue-600" },
  restaurant: { icon: Store, color: "bg-orange-500/10 text-orange-600" },
  driver_offer: { icon: Truck, color: "bg-amber-500/10 text-amber-600" },
  driver: { icon: Truck, color: "bg-emerald-500/10 text-emerald-600" },
  admin: { icon: ShieldCheck, color: "bg-purple-500/10 text-purple-600" },
};

const damascusDateTime = (iso: string) =>
  new Intl.DateTimeFormat(APP_LOCALE, {
    timeZone: "Asia/Damascus",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(iso));

const short = (v: unknown): string => {
  if (v === null || v === undefined) return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
};

const BeforeAfter: React.FC<{ before: unknown; after: unknown }> = ({ before, after }) => {
  const b = before && typeof before === "object" ? (before as Record<string, unknown>) : {};
  const a = after && typeof after === "object" ? (after as Record<string, unknown>) : {};
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => k !== "_label");
  if (keys.length === 0) return null;
  return (
    <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
      {keys.map((k) => (
        <li key={k} className="flex flex-wrap items-center gap-1">
          <span className="font-mono" dir="ltr">
            {k}
          </span>
          :<span dir="ltr">{short(b[k])}</span>
          <span>←</span>
          <span dir="ltr">{short(a[k])}</span>
        </li>
      ))}
    </ul>
  );
};

const EventRow: React.FC<{ event: TimelineEvent; last: boolean }> = ({ event, last }) => {
  const style = KIND_STYLE[event.kind] ?? { icon: CircleDot, color: "bg-muted text-muted-foreground" };
  const Icon = style.icon;
  const reason = timelineReason(event);
  const isSystem = !event.actor_name && !event.actor_role;
  const actor = isSystem
    ? "النظام"
    : `${event.actor_name ?? ""}${roleLabel(event.actor_role) ? ` (${roleLabel(event.actor_role)})` : ""}`.trim();
  return (
    <li className="relative flex gap-3 pb-6">
      {!last && <span className="absolute start-4 top-9 bottom-0 w-px -translate-x-1/2 bg-border rtl:translate-x-1/2" />}
      <span className={cn("z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full", style.color)}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-medium text-foreground">{timelineSentence(event)}</span>
          <span className="text-xs text-muted-foreground tabular-nums">{damascusDateTime(event.at)}</span>
        </div>
        <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <UserRound className="h-3 w-3" />
          {actor}
        </div>
        {reason && <p className="mt-1 text-sm text-muted-foreground">السبب: {reason}</p>}
        {event.kind === "admin" && <BeforeAfter before={event.details.before} after={event.details.after} />}
      </div>
    </li>
  );
};

export const OrderTimelinePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const orderParam = (searchParams.get("order") ?? "").trim();
  const [input, setInput] = useState(orderParam);

  useEffect(() => {
    setInput(orderParam);
  }, [orderParam]);

  const { data, isLoading, isError, error, refetch } = useOrderTimeline(orderParam);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = input.trim();
    setSearchParams(value ? { order: value } : {}, { replace: true });
  };

  const created = data?.find((e) => e.kind === "order" && e.event === "created");
  const lastStatus = [...(data ?? [])].reverse().find((e) => e.kind === "status");
  const amount = created?.details.amount;

  return (
    <div className="space-y-6">
      <PageHeader title="قصة الطلب" subtitle="كل ما حدث للطلب من كل الأطراف بترتيب زمني" />

      <form onSubmit={submit} className="flex max-w-md gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="رقم الطلب، مثل AAA258"
          dir="ltr"
          className="text-start"
        />
        <Button type="submit" disabled={!input.trim()}>
          <Search className="h-4 w-4" />
          بحث
        </Button>
      </form>

      {!orderParam ? (
        <EmptyState icon={Search} title="ابحث برقم الطلب" description="اكتب رقم الطلب لعرض قصته الكاملة." />
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">جارٍ التحميل...</p>
      ) : isError ? (
        error instanceof Error && error.message.includes("لا يوجد طلب") ? (
          <EmptyState title="لا يوجد طلب بهذا الرقم" description="تحقق من الرقم وأعد البحث." />
        ) : (
          <ErrorState
            title="تعذّر تحميل قصة الطلب"
            description={error instanceof Error ? error.message : undefined}
            retryLabel="إعادة المحاولة"
            onRetry={() => refetch()}
          />
        )
      ) : (
        <Card className="p-5">
          <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border pb-4 text-sm">
            <span className="font-semibold text-foreground" dir="ltr">
              #{String(created?.details.order_number ?? orderParam)}
            </span>
            {created?.details.restaurant_name != null && <span>{String(created.details.restaurant_name)}</span>}
            {amount != null && <span className="tabular-nums">{formatCurrency(Number(amount))}</span>}
            {lastStatus && (
              <Badge variant="secondary">
                {ORDER_STATUS_LABELS_AR[lastStatus.event as OrderStatus] ?? lastStatus.event}
              </Badge>
            )}
          </div>
          {data && data.length > 0 ? (
            <ol>
              {data.map((event, i) => (
                <EventRow key={`${event.at}-${i}`} event={event} last={i === data.length - 1} />
              ))}
            </ol>
          ) : (
            <EmptyState title="لا توجد أحداث لهذا الطلب" />
          )}
        </Card>
      )}
    </div>
  );
};
