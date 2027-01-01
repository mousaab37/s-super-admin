import { describe, expect, it, vi } from "vitest";
import { mapRowToOrder } from "./ordersApi";

vi.mock("../../../lib/supabase/client", () => ({ supabase: {} }));

describe("mapRowToOrder", () => {
  it("يعامل الطلب بلا order_type كتوصيل، ويقبل عنواناً فارغاً", () => {
    expect(mapRowToOrder({ id: 1 }).order_type).toBe("delivery");
    expect(mapRowToOrder({ id: 2, order_type: "pickup", address_id: null })).toMatchObject({
      order_type: "pickup",
      address_id: null,
    });
  });

  it("ينقل ملاحظتي المطعم والكابتن مع فاصل الأسطر، والفارغ null", () => {
    expect(mapRowToOrder({ id: 1, restaurant_note: "سطر\nسطر", driver_note: "" })).toMatchObject({
      restaurant_note: "سطر\nسطر",
      driver_note: null,
    });
  });

  it("يُبقي مسافة العرض وحلقته", () => {
    const offer = { id: 1, driver_id: 2, response: "pending", distance_km: "1.4", ring: 2 };
    const empty = { id: 3, driver_id: 4, response: "expired", distance_km: null, ring: null };

    expect(mapRowToOrder({ id: 9, offers: [offer, empty] }).offers).toMatchObject([
      { distance_km: 1.4, ring: 2 },
      { distance_km: null, ring: null },
    ]);
  });
});
