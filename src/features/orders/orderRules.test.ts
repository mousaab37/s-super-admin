import { describe, expect, it } from "vitest";
import { allowedNextStatuses, isOrderLate, isOrderUrgent } from "./orderRules";

const order = (
  order_type: "delivery" | "pickup",
  status: Parameters<typeof allowedNextStatuses>[0]["status"],
) => ({ order_type, status });

describe("allowedNextStatuses", () => {
  it("توصيل بلا تجاوز: كما كان", () => {
    expect(allowedNextStatuses(order("delivery", "pending"), false)).toEqual(["cancelled", "no_driver_found"]);
    expect(allowedNextStatuses(order("delivery", "ready_for_pickup"), false)).toEqual(["cancelled"]);
    expect(allowedNextStatuses(order("delivery", "out_for_delivery"), false)).toEqual(["delivered", "cancelled"]);
  });

  it("توصيل مع التجاوز: كل الحالات عدا الحالية و«مقبول»", () => {
    expect(allowedNextStatuses(order("delivery", "ready_for_pickup"), true)).toEqual([
      "pending", "preparing", "out_for_delivery", "delivered", "cancelled", "rejected", "no_driver_found",
    ]);
  });

  it("استلام بلا تجاوز: «تم التسليم» من «جاهز»، ولا «لم يتوفر كابتن»", () => {
    expect(allowedNextStatuses(order("pickup", "pending"), false)).toEqual(["cancelled"]);
    expect(allowedNextStatuses(order("pickup", "preparing"), false)).toEqual(["ready_for_pickup", "cancelled"]);
    expect(allowedNextStatuses(order("pickup", "ready_for_pickup"), false)).toEqual(["delivered", "cancelled"]);
  });

  it("استلام مع التجاوز: بلا «في الطريق» ولا «لم يتوفر كابتن»", () => {
    expect(allowedNextStatuses(order("pickup", "cancelled"), true)).toEqual([
      "pending", "preparing", "ready_for_pickup", "delivered", "rejected",
    ]);
  });
});

describe("isOrderUrgent", () => {
  it("توصيل قيد التحضير بلا كابتن عاجل، واستلام مثله ليس عاجلاً", () => {
    expect(isOrderUrgent({ order_type: "delivery", status: "preparing", driver_id: null })).toBe(true);
    expect(isOrderUrgent({ order_type: "pickup", status: "preparing", driver_id: null })).toBe(false);
  });

  it("بانتظار التأكيد عاجل", () => {
    expect(isOrderUrgent({ order_type: "delivery", status: "pending", driver_id: null })).toBe(true);
  });
});

describe("isOrderLate", () => {
  const now = Date.parse("2026-12-28T12:00:00Z");
  const ready = { order_type: "pickup" as const, status: "ready_for_pickup" as const, late_status: null };

  it("استلام جاهز تجاوز المهلة متأخر، وقبلها لا", () => {
    expect(isOrderLate({ ...ready, stage_deadline_at: "2026-12-28T11:59:00Z" }, now)).toBe(true);
    expect(isOrderLate({ ...ready, stage_deadline_at: "2026-12-28T12:01:00Z" }, now)).toBe(false);
    expect(isOrderLate({ ...ready, stage_deadline_at: null }, now)).toBe(false);
  });

  it("التوصيل يعتمد late_status وحدها", () => {
    const d = { order_type: "delivery" as const, status: "ready_for_pickup" as const, stage_deadline_at: "2026-12-28T11:00:00Z" };
    expect(isOrderLate({ ...d, late_status: null }, now)).toBe(false);
    expect(isOrderLate({ ...d, late_status: "ready_for_pickup" }, now)).toBe(true);
  });
});
