import { beforeEach, describe, expect, it, vi } from "vitest";
import { restaurantsSupabaseApi } from "./restaurantsSupabaseApi";

const from = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase/client", () => ({ supabase: { from } }));

function mockWrite(data: unknown[]) {
  const chain = () => ({ eq: () => ({ select: async () => ({ data, error: null }) }) });
  from.mockReturnValue({ update: chain, delete: chain });
}

beforeEach(() => from.mockReset());

describe.each(["toggleOpen", "toggleActive"] as const)("%s", (fn) => {
  it("is a refusal when no row changed", async () => {
    mockWrite([]);
    expect(await restaurantsSupabaseApi[fn]("1", true)).toMatchObject({
      success: false,
      error: { code: "42501" },
    });
  });

  it("succeeds when the row changed", async () => {
    mockWrite([{ id: "1" }]);
    expect(await restaurantsSupabaseApi[fn]("1", true)).toEqual({ success: true, error: null });
  });
});

describe("deleteRestaurant", () => {
  it("is a refusal when no row was deleted", async () => {
    mockWrite([]);
    expect(await restaurantsSupabaseApi.deleteRestaurant("1")).toMatchObject({
      success: false,
      error: { code: "42501" },
    });
  });
});
