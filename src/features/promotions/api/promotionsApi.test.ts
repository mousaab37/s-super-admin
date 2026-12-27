import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

async function sentRow(fn: keyof typeof promotionsApi, patch: Record<string, unknown>) {
  const update = vi.fn((_row: Record<string, unknown>) => ({
    eq: () => ({ select: () => Object.assign(Promise.resolve(rows([{ id: "1" }])), { single: async () => rows({}) }) }),
  }));
  from.mockReturnValue({ update });
  await (promotionsApi[fn] as (id: string, p: object) => Promise<unknown>)("1", { title: "t", ...patch });
  return update.mock.calls[0][0];
}

describe.each([
  ["updateCoupon", "startDate", "start_date", "2026-12-20T10:00:00.000Z"],
  ["updatePlatformOffer", "validFrom", "valid_from", "2026-12-20T10:00:00.000Z"],
  ["updateDeliveryOffer", "validFrom", "valid_from", "2026-12-20T10:00:00.000Z"],
  ["updateItemDiscount", "validFrom", "valid_from", null],
] as const)("%s start date", (fn, field, column, cleared) => {
  const sent = (patch: Record<string, unknown>) => sentRow(fn, patch);

  beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-20T10:00:00Z") }));
  afterEach(() => vi.useRealTimers());

  it("handles a cleared date", async () => {
    for (const empty of [null, ""]) expect((await sent({ [field]: empty }))[column]).toBe(cleared);
  });

  it("leaves an unmentioned date alone", async () => {
    expect(await sent({})).not.toHaveProperty(column);
  });

  it("sends a given date", async () => {
    expect((await sent({ [field]: "2026-12-10T11:30:00.000Z" }))[column]).toBe("2026-12-10T11:30:00.000Z");
    expect((await sent({ [field]: "2026-12-10" }))[column]).toBe("2026-12-09T21:00:00.000Z");
  });
});

it.each(["updatePlatformOffer", "updateDeliveryOffer"] as const)("%s is a refusal when no row changed", async (fn) => {
  mockDb(rows([]));
  const payload = { title: "t" } as Parameters<typeof promotionsApi.updatePlatformOffer>[1] &
    Parameters<typeof promotionsApi.updateDeliveryOffer>[1];
  expect(await promotionsApi[fn]("1", payload)).toMatchObject({ error: { code: "42501" } });
});

describe.each([
  ["updateCoupon", "endDate", "end_date"],
  ["updatePlatformOffer", "validUntil", "valid_until"],
  ["updateDeliveryOffer", "validUntil", "valid_until"],
  ["updateItemDiscount", "validUntil", "valid_until"],
] as const)("%s end date", (fn, field, column) => {
  it("sends a full timestamp unchanged and a plain day as its Damascus end", async () => {
    expect((await sentRow(fn, { [field]: "2026-12-20T12:00:00.000Z" }))[column]).toBe("2026-12-20T12:00:00.000Z");
    expect((await sentRow(fn, { [field]: "2026-12-20" }))[column]).toBe("2026-12-20T20:59:59.000Z");
  });

  it("sends null for a cleared date", async () => {
    for (const empty of [null, ""]) expect((await sentRow(fn, { [field]: empty }))[column]).toBeNull();
  });
});

describe.each(["updateCoupon", "updateItemDiscount"] as const)("%s refusal", (fn) => {
  const failWith = (error: unknown) =>
    from.mockReturnValue({
      update: () => ({ eq: () => ({ select: () => ({ single: async () => ({ data: null, error }) }) }) }),
    });

  it("is a refusal when no row changed", async () => {
    failWith({ code: "PGRST116", message: "no rows" });
    expect(await promotionsApi[fn]("1", { title: "t" })).toMatchObject({ error: { code: "42501" } });
  });
});
