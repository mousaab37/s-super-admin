import React, { useState } from "react";
import { ChevronDown, ChevronLeft, FileText } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "../../../components/ui/sheet";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Button } from "../../../components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../components/ui/table";
import { EmptyState, ErrorState } from "../../../components/shared/EmptyState";
import { dateInputToIso, formatCurrency, formatCurrencyExact, formatDate } from "../../../lib/utils";
import { useLedgerStatement } from "../hooks/useLedger";
import {
  balanceLabel,
  ledgerEntryLabel,
  SETTLEMENT_DIRECTION_LABELS_AR,
  settlementMethodLabel,
  type BalanceTone,
} from "../ledgerLabels";
import { BalanceBadge } from "./BalanceBadge";
import { LedgerAccountActions } from "./LedgerAccountActions";
import type {
  LedgerAccountType,
  LedgerAccountRef,
  LedgerSettlementDetail,
  LedgerStatementRow,
} from "../types";

interface LedgerStatementSheetProps {
  accountType: LedgerAccountType;
  account: LedgerAccountRef | null;
  onClose: () => void;
}

const TONE_TEXT: Record<BalanceTone, string> = {
  warning: "text-warning-strong",
  success: "text-success-strong",
  muted: "text-muted-foreground",
};

/** مبلغ دقيق بلا إشارة، مع نص الاتجاه ملوّناً (قيود الكشف قد تحمل كسوراً مثل 73.5). */
const SignedAmount: React.FC<{ amount: number }> = ({ amount }) => {
  const label = balanceLabel(amount);
  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <span className="tabular-nums font-medium">{formatCurrencyExact(Math.abs(amount))}</span>
      <span className={`text-xs ${TONE_TEXT[label.tone]}`}>{label.text}</span>
    </span>
  );
};

const DetailLine: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-center justify-between gap-3 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="tabular-nums">{children}</span>
  </div>
);

const OrderDetails: React.FC<{ row: LedgerStatementRow; accountType: LedgerAccountType }> = ({
  row,
  accountType,
}) => {
  const details = row.details;
  if (!details) return null;
  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
      {accountType === "restaurant" ? (
        details.pickup_payment_amount !== null && (
          <DetailLine label="استلم من الكابتن">
            {formatCurrency(details.pickup_payment_amount)}
          </DetailLine>
        )
      ) : (
        <>
          {details.customer_payment_amount !== null && (
            <DetailLine label="قبض من الزبون">
              {formatCurrency(details.customer_payment_amount)}
            </DetailLine>
          )}
          {details.pickup_payment_amount !== null && (
            <DetailLine label="دفع للمطعم">{formatCurrency(details.pickup_payment_amount)}</DetailLine>
          )}
        </>
      )}
      {details.entries.map((entry, idx) => {
        const label = balanceLabel(entry.amount);
        return (
          <DetailLine key={`${entry.entry_type}-${idx}`} label={ledgerEntryLabel(entry.entry_type)}>
            <span className="inline-flex items-center gap-2">
              <span className="font-medium">{formatCurrencyExact(Math.abs(entry.amount))}</span>
              <span className={`text-xs ${TONE_TEXT[label.tone]}`}>{label.text}</span>
            </span>
          </DetailLine>
        );
      })}
    </div>
  );
};

const SettlementDetails: React.FC<{ settlement: LedgerSettlementDetail }> = ({ settlement }) => (
  <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
    <DetailLine label="الاتجاه">{SETTLEMENT_DIRECTION_LABELS_AR[settlement.direction]}</DetailLine>
    <DetailLine label="المبلغ">{formatCurrency(settlement.amount)}</DetailLine>
    {settlement.submitted_at && (
      <DetailLine label="تاريخ الإرسال">{formatDate(settlement.submitted_at)}</DetailLine>
    )}
    {settlement.reviewed_at && (
      <DetailLine label="تاريخ التأكيد">{formatDate(settlement.reviewed_at)}</DetailLine>
    )}
  </div>
);

const StatementRowView: React.FC<{ row: LedgerStatementRow; accountType: LedgerAccountType }> = ({
  row,
  accountType,
}) => {
  const [open, setOpen] = useState(false);
  const isOrder = row.kind === "order";
  const settlement = row.kind === "settlement" ? row.details?.settlement ?? null : null;
  const isAdjustment = row.kind === "adjustment";
  const expandable = (isOrder && Boolean(row.details)) || Boolean(settlement);
  const description = isOrder
    ? `طلب ${row.order_number ?? ""}`.trim()
    : settlement
    ? [ledgerEntryLabel("settlement"), settlementMethodLabel(settlement.method), settlement.reference].join(" · ")
    : isAdjustment
    ? ledgerEntryLabel("adjustment")
    : [ledgerEntryLabel(row.kind), row.note].filter(Boolean).join(" - ");

  return (
    <>
      <TableRow>
        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
          {formatDate(row.occurred_at)}
        </TableCell>
        <TableCell>
          {expandable ? (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-primary transition-colors"
            >
              {open ? <ChevronDown className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              {description}
            </button>
          ) : (
            <div className="flex flex-col gap-0.5">
              <span className="text-sm">{description}</span>
              {isAdjustment && row.note && (
                <span className="text-xs text-muted-foreground">{row.note}</span>
              )}
            </div>
          )}
        </TableCell>
        <TableCell className="text-end">
          <SignedAmount amount={row.net_amount} />
        </TableCell>
        <TableCell className="text-end">
          <SignedAmount amount={row.running_balance} />
        </TableCell>
      </TableRow>
      {open && (
        <TableRow>
          <TableCell colSpan={4} className="bg-muted/10">
            {settlement ? (
              <SettlementDetails settlement={settlement} />
            ) : (
              <OrderDetails row={row} accountType={accountType} />
            )}
          </TableCell>
        </TableRow>
      )}
    </>
  );
};

export const LedgerStatementSheet: React.FC<LedgerStatementSheetProps> = ({
  accountType,
  account,
  onClose,
}) => {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const statement = useLedgerStatement(
    {
      accountType,
      accountId: account?.account_id ?? "",
      from: from ? dateInputToIso(from, "start") : undefined,
      to: to ? dateInputToIso(to, "end") : undefined,
    },
    Boolean(account)
  );

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setFrom("");
      setTo("");
      onClose();
    }
  };

  const rows = statement.data ?? [];

  return (
    <Sheet open={Boolean(account)} onOpenChange={handleOpenChange}>
      <SheetContent side="end" className="w-full max-w-3xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>كشف حساب {account?.account_name}</SheetTitle>
          <SheetDescription className="flex items-center gap-2">
            <span>الرصيد الحالي</span>
            {account && (
              <BalanceBadge
                amount={account.balance_rounded}
                formattedAbs={formatCurrency(Math.abs(account.balance_rounded))}
              />
            )}
          </SheetDescription>
          {account && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <LedgerAccountActions key={account.account_id} accountType={accountType} account={account} />
            </div>
          )}
        </SheetHeader>

        <div className="mt-5 flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="ledger-from" className="text-xs">من تاريخ</Label>
            <Input
              id="ledger-from"
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
              className="h-9 w-40"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ledger-to" className="text-xs">إلى تاريخ</Label>
            <Input
              id="ledger-to"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
              className="h-9 w-40"
            />
          </div>
          {(from || to) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              مسح الفترة
            </Button>
          )}
        </div>

        <div className="mt-5">
          {statement.isError ? (
            <ErrorState
              title="تعذّر تحميل كشف الحساب"
              description={statement.error instanceof Error ? statement.error.message : undefined}
              retryLabel="إعادة المحاولة"
              onRetry={() => statement.refetch()}
            />
          ) : statement.isLoading ? (
            <div className="space-y-2" aria-busy="true">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="h-10 animate-pulse motion-reduce:animate-none rounded-lg bg-muted/60" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="لا توجد حركات"
              description="لا توجد قيود مسجّلة لهذا الحساب في الفترة المحددة."
            />
          ) : (
            <div className="rounded-lg border border-border bg-card overflow-x-auto">
              <Table className="text-sm">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-medium text-muted-foreground">التاريخ</TableHead>
                    <TableHead className="text-xs font-medium text-muted-foreground">البيان</TableHead>
                    <TableHead className="text-end text-xs font-medium text-muted-foreground">الصافي</TableHead>
                    <TableHead className="text-end text-xs font-medium text-muted-foreground">الرصيد بعده</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <StatementRowView key={row.row_key} row={row} accountType={accountType} />
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
