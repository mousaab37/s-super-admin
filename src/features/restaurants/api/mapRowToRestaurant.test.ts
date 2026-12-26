import { describe, expect, it, vi } from "vitest";
import { mapRowToRestaurant } from "./restaurantsSupabaseApi";

vi.mock("../../../lib/supabase/client", () => ({ supabase: {} }));

describe("mapRowToRestaurant", () => {
  it("keeps a zero commission and a zero minimum order", () => {
    const r = mapRowToRestaurant({ id: "1", restaurant_name: "x", commission_rate: 0, minimum_order: 0 });
    expect(r.commissionRate).toBe(0);
    expect(r.minimumOrder).toBe(0);
  });

  it("reads an empty minimum order as 0", () => {
    const r = mapRowToRestaurant({ id: "1", restaurant_name: "x", commission_rate: 15, minimum_order: null });
    expect(r.minimumOrder).toBe(0);
  });
});
