import { beforeEach, describe, expect, it, vi } from "vitest";
import { promotionsApi } from "./promotionsApi";

const from = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase/client", () => ({ supabase: { from } }));

type Result = { data: unknown; error: unknown };
const rows = (data: unknown): Result => ({ data, error: null });

/** DELETE/UPDATE resolve at .select(); the follow-up read resolves at .maybeSingle(). */
function mockDb(write: Result, read: Result = rows(null)) {
  from.mockImplementation(() => ({
    delete: () => ({ eq: () => ({ select: async () => write }) }),
    update: () => ({ eq: () => ({ select: async () => write }) }),
    select: () => ({ eq: () => ({ maybeSingle: async () => read }) }),
  }));
}

beforeEach(() => from.mockReset());

describe.each([
  ["coupons", "deleteCoupon"],
  ["item_discounts", "deleteItemDiscount"],
  ["platform_offers", "deletePlatformOffer"],
  ["delivery_offers", "deleteDeliveryOffer"],
] as const)("%s delete", (table, fn) => {
  it("reports a deleted row", async () => {
    mockDb(rows([{ id: "1" }]));
    expect(await promotionsApi[fn]("1")).toMatchObject({ error: null, archived: false });
    expect(from).toHaveBeenCalledWith(table);
  });

  it("reports an archived row when it is left inactive", async () => {
    mockDb(rows([]), rows({ is_active: false }));
    expect(await promotionsApi[fn]("1")).toMatchObject({ error: null, archived: true });
  });

  it("reports a refusal when the row is left active", async () => {
    mockDb(rows([]), rows({ is_active: true }));
    expect(await promotionsApi[fn]("1")).toMatchObject({ error: { code: "42501" }, archived: false });
  });

  it("treats a missing row as already deleted", async () => {
    mockDb(rows([]), rows(null));
    expect(await promotionsApi[fn]("1")).toMatchObject({ error: null, archived: false });
  });

  it("returns the error when the follow-up read fails", async () => {
    const error = { code: "XX000", message: "boom" };
    mockDb(rows([]), { data: null, error });
    expect(await promotionsApi[fn]("1")).toMatchObject({ error, archived: false });
  });
});

describe.each([
  "toggleCouponActive",
  "toggleItemDiscountActive",
  "togglePlatformOfferActive",
  "toggleDeliveryOfferActive",
] as const)("%s", (fn) => {
  it("is a refusal when no row changed", async () => {
    mockDb(rows([]));
    expect(await promotionsApi[fn]("1", true)).toMatchObject({ error: { code: "42501" } });
  });

  it("succeeds when the row changed", async () => {
    mockDb(rows([{ id: "1" }]));
    expect(await promotionsApi[fn]("1", true)).toMatchObject({ error: null });
  });
});
