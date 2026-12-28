import React from "react";
import { DollarSign, Percent } from "lucide-react";
import type { Order, OrderDiscount } from "../types";
import { cn, formatCurrency, formatCurrencyExact } from "../../../lib/utils";
import { Badge } from "../../../components/ui/badge";
import { FunderBadge } from "../../promotions/components/FunderBadge";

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
        tone === "success" ? "text-success-strong font-medium" : "text-muted-foreground",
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

/** مبلغ من اللقطة، أو «—» إن كان العمود فارغاً (لا صفر صامت) */
const amount = (v: number | null, exact = false): string =>
  v === null ? "—" : exact ? formatCurrencyExact(v) : formatCurrency(v);

/** نسبة من اللقطة كما هي (10 ← 10%) */
const percent = (v: number | null): string => (v === null ? "—" : `${v}%`);

const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-2">
    <div className="text-xs font-medium text-muted-foreground">{title}</div>
    {children}
  </div>
);

const DISCOUNT_TYPE_LABELS: Record<OrderDiscount["discount_type"], string> = {
  item: "خصم صنف",
  coupon: "كوبون",
  free_delivery: "توصيل مجاني",
  delivery: "خصم توصيل",
};

/** المصدر: كوبون + الكود، أو عرض صنف، أو عرض منصة + العنوان */
const discountSourceLabel = (d: OrderDiscount): string => {
  if (d.source === "COUPON") return `كوبون ${d.coupon_code ?? ""}`.trim();
  if (d.source === "PLATFORM_OFFER") return `عرض منصة${d.title ? `: ${d.title}` : ""}`;
  if (d.source === "DELIVERY_OFFER") return `عرض توصيل${d.title ? `: ${d.title}` : ""}`;
  return `عرض صنف${d.title ? `: ${d.title}` : ""}`;
};

const DiscountLine: React.FC<{ discount: OrderDiscount }> = ({ discount }) => {
  const reversed = discount.reversed_at !== null;
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
        <span className="text-foreground">{discountSourceLabel(discount)}</span>
        {discount.funder && <FunderBadge funder={discount.funder} />}
        <span className="text-muted-foreground">{DISCOUNT_TYPE_LABELS[discount.discount_type]}</span>
        {reversed && <Badge variant="destructive">مُلغى</Badge>}
      </div>
      <span className={cn("font-mono font-medium shrink-0", reversed && "line-through text-muted-foreground")}>
        {formatCurrencyExact(discount.discount_amount)}
      </span>
    </div>
  );
};

export const OrderMoneyBreakdown: React.FC<OrderMoneyBreakdownProps> = ({ order }) => {
  const { money } = order;
  const discounts = order.discounts ?? [];
  const isPickup = order.order_type === "pickup";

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

          {!isPickup && (
            <Row
              label={`رسوم التوصيل (${order.delivery_distance_km || 0} كم × ${formatCurrency(order.delivery_rate_per_km)} + الأساسي ${formatCurrency(order.delivery_base_fee)})`}
              value={`+${formatCurrency(order.delivery_fee_amount)}`}
            />
          )}

          {order.discount_amount > 0 && (
            <Row
              tone="success"
              label={
                <span className="flex items-center gap-1">
                  <Percent className="w-3.5 h-3.5" />
                  خصم الكوبون
                </span>
              }
              value={`−${formatCurrency(order.discount_amount)}`}
            />
          )}

          <Row emphasis label="المطلوب من الزبون كاش" value={formatCurrency(order.total_amount)} />

          <Row
            label="عمولة المنصة المقررة من المطعم"
            value={formatCurrency(order.platform_commission_amount)}
          />

          <p className="text-xs text-muted-foreground">
            طلب أُنشئ قبل النظام المالي: لا توجد له ضريبة ولا دفعة استلام ولا عمولة كابتن
          </p>
        </>
      ) : (
        <>
          <Group title="الزبون">
            {/* أساس العمولة = الأصناف بعد خصم المطعم فقط (المواصفة §2) */}
            <Row label="الأصناف بعد خصم المطعم" value={amount(money.commission_base_amount, true)} />
            {(money.tax_amount ?? 0) > 0 && (
              <Row
                label={`ضريبة المطعم (${percent(money.tax_rate)})`}
                value={amount(money.tax_amount, true)}
              />
            )}
            {(money.restaurant_discount_amount ?? 0) > 0 && (
              <Row label="خصم المطعم" value={`−${amount(money.restaurant_discount_amount, true)}`} />
            )}
            {(money.platform_discount_amount ?? 0) > 0 && (
              <Row
                tone="success"
                label="خصم المنصة (كوبون)"
                value={`−${amount(money.platform_discount_amount, true)}`}
              />
            )}
            {!isPickup && (
              <>
                <Row
                  label={`التوصيل (${order.delivery_distance_km ?? 0} كم)`}
                  value={
                    money.is_free_delivery
                      ? "مجاني على حساب المنصة"
                      : formatCurrency(order.delivery_fee_amount)
                  }
                  hint={
                    money.is_free_delivery
                      ? undefined
                      : `الأكبر بين الحد الأدنى ${amount(money.delivery_min_fee)} والكيلومترات مقرّبة للأعلى × ${formatCurrency(order.delivery_rate_per_km)}. المسافة = الخط المستقيم × ${money.delivery_distance_factor ?? "—"}`
                  }
                />
                {!money.is_free_delivery && money.delivery_discount_amount > 0 && (
                  <Row
                    tone="success"
                    label="خصم التوصيل (على حساب المنصة)"
                    value={`−${amount(money.delivery_discount_amount, true)}`}
                  />
                )}
              </>
            )}
            <Row emphasis label="دفعة الزبون" value={amount(money.customer_payment_amount)} />
          </Group>

          {discounts.length > 0 && (
            <Group title="الخصومات المطبَّقة">
              {discounts.map((d) => (
                <DiscountLine key={d.id} discount={d} />
              ))}
            </Group>
          )}

          {isPickup ? (
            <Group title="النقد عند الاستلام">
              <Row label="يدفعه الزبون للمطعم" value={amount(money.customer_payment_amount)} />
            </Group>
          ) : (
            <Group title="النقد عند التوصيل">
              <Row
                label="يدفعه الكابتن للمطعم عند الاستلام"
                value={amount(money.pickup_payment_amount)}
              />
              <Row label="يقبضه الكابتن من الزبون" value={amount(money.customer_payment_amount)} />
            </Group>
          )}

          <Group title="المنصة">
            <Row
              label={`عمولة المنصة من المطعم (${percent(money.commission_rate)})`}
              value={amount(money.commission_amount, true)}
            />
            {!isPickup && (
              <>
                <Row
                  label={`عمولة المنصة من التوصيل (${percent(money.driver_commission_rate)})`}
                  value={amount(money.driver_commission_amount, true)}
                />
                <Row label="مستحق الكابتن" value={amount(money.driver_payout_amount, true)} />
              </>
            )}
          </Group>

          <p className="text-xs text-muted-foreground">
            المبالغ المتبادلة مقرّبة للأعلى إلى مضاعفات {money.rounding_unit ?? "—"}. العمولات دقيقة
          </p>
        </>
      )}
    </div>
  );
};
