import React from "react";
import { DollarSign, Percent } from "lucide-react";
import type { Order } from "../types";
import { cn, formatCurrency, formatCurrencyExact } from "../../../lib/utils";
import { Badge } from "../../../components/ui/badge";

interface OrderMoneyBreakdownProps {
  order: Order;
}

interface RowProps {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "muted" | "success";
  emphasis?: boolean;
}

const Row: React.FC<RowProps> = ({ label, value, hint, tone = "muted", emphasis = false }) => (
  <div>
    <div
      className={cn(
        "flex justify-between items-center",
        tone === "success" ? "text-success font-medium" : "text-muted-foreground",
        emphasis && "pt-2 border-t text-sm font-bold text-foreground"
      )}
    >
      <span>{label}</span>
      <span className={cn("font-mono", emphasis ? "text-base text-foreground" : "font-medium")}>
        {value}
      </span>
    </div>
    {hint && <div className="text-xs text-muted-foreground/80 mt-0.5">{hint}</div>}
  </div>
);

const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-2">
    <div className="text-xs font-medium text-muted-foreground">{title}</div>
    {children}
  </div>
);

export const OrderMoneyBreakdown: React.FC<OrderMoneyBreakdownProps> = ({ order }) => {
  const { money } = order;

  return (
    <div className="p-4 rounded-lg border bg-card space-y-2.5 text-xs">
      <h4 className="font-semibold text-sm flex items-center gap-1.5 pb-1 border-b">
        <DollarSign className="w-4 h-4 text-primary" />
        <span>التفصيل المالي</span>
        {money === null && <Badge variant="secondary">قبل النظام المالي</Badge>}
      </h4>

      {money === null ? (
        <>
          <Row label="مجموع الوجبات" value={formatCurrency(order.subtotal_amount)} />

          <Row
            label={`رسوم التوصيل (${order.delivery_distance_km || 0} كم × ${formatCurrency(order.delivery_rate_per_km)} + الأساسي ${formatCurrency(order.delivery_base_fee)}):`}
            value={`+${formatCurrency(order.delivery_fee_amount)}`}
          />

          {order.discount_amount > 0 && (
            <Row
              tone="success"
              label={
                <span className="flex items-center gap-1">
                  <Percent className="w-3.5 h-3.5" />
                  خصم الكوبون:
                </span>
              }
              value={`−${formatCurrency(order.discount_amount)}`}
            />
          )}

          <Row emphasis label="المطلوب من الزبون كاش" value={formatCurrency(order.total_amount)} />

          <Row
            label="عمولة المنصة المقررة من المطعم:"
            value={formatCurrency(order.platform_commission_amount)}
          />

          <p className="text-xs text-muted-foreground">
            طلب أُنشئ قبل النظام المالي: لا توجد له ضريبة ولا دفعة استلام ولا عمولة كابتن
          </p>
        </>
      ) : (
        <>
          <Group title="الزبون">
            <Row label="مجموع الأصناف" value={formatCurrency(money.commission_base_amount)} />
            {money.tax_amount > 0 && (
              <Row
                label={`ضريبة المطعم (${money.tax_rate}%)`}
                value={formatCurrency(money.tax_amount)}
              />
            )}
            {money.restaurant_discount_amount > 0 && (
              <Row
                label="خصم المطعم"
                value={`−${formatCurrency(money.restaurant_discount_amount)}`}
              />
            )}
            {money.platform_discount_amount > 0 && (
              <Row
                tone="success"
                label="خصم المنصة (كوبون)"
                value={`−${formatCurrency(money.platform_discount_amount)}`}
              />
            )}
            <Row
              label={`التوصيل (${order.delivery_distance_km ?? 0} كم)`}
              value={
                money.is_free_delivery
                  ? "مجاني على حساب المنصة"
                  : formatCurrency(order.delivery_fee_amount)
              }
              hint={`الأكبر بين الحد الأدنى ${money.delivery_min_fee} و ⌈كم⌉ × ${order.delivery_rate_per_km}`}
            />
            <Row emphasis label="دفعة الزبون" value={formatCurrency(money.customer_payment_amount)} />
          </Group>

          <Group title="النقد عند التوصيل">
            <Row
              label="يدفعه الكابتن للمطعم عند الاستلام"
              value={formatCurrency(money.pickup_payment_amount)}
            />
            <Row
              label="يقبضه الكابتن من الزبون"
              value={formatCurrency(money.customer_payment_amount)}
            />
          </Group>

          <Group title="المنصة">
            <Row
              label={`عمولة المنصة من المطعم (${money.commission_rate}%)`}
              value={formatCurrencyExact(money.commission_amount)}
            />
            <Row
              label={`عمولة المنصة من التوصيل (${money.driver_commission_rate}%)`}
              value={formatCurrencyExact(money.driver_commission_amount)}
            />
            <Row label="مستحق الكابتن" value={formatCurrencyExact(money.driver_payout_amount)} />
          </Group>

          <p className="text-xs text-muted-foreground">
            المبالغ المتبادلة مقرّبة للأعلى إلى مضاعفات {money.rounding_unit}. العمولات دقيقة
          </p>
        </>
      )}
    </div>
  );
};
