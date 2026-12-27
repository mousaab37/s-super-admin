import { beforeEach, describe, expect, it, vi } from "vitest";
import { driversApi } from "./driversApi";

const { from, rpc } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock("../../../lib/supabase/client", () => ({ supabase: { from, rpc } }));

const profiles = [
  { id: "a", full_name: "أ" },
  { id: "b", full_name: "ب" },
  { id: "c", full_name: "ج" },
];

let counts: { data: unknown; error: { message: string } | null };

beforeEach(() => {
  from.mockImplementation((table: string) => ({
    select: () => ({
      eq: async () => ({ data: profiles, error: null }),
      in: async () => ({ data: table === "driver_profiles" ? [] : null, error: null }),
    }),
  }));
  rpc.mockImplementation(async (name: string) =>
    name === "admin_driver_delivery_counts" ? counts : { data: [], error: null },
  );
});

const deliveries = async () =>
  Object.fromEntries((await driversApi.getDrivers()).map((d) => [d.id, d.completedDeliveries]));

describe("getDrivers completedDeliveries", () => {
  it("fills counts from the server, and a driver missing from the result is 0", async () => {
    counts = {
      data: [
        { driver_id: "a", delivered_count: 1500 },
        { driver_id: "b", delivered_count: "7" },
      ],
      error: null,
    };
    expect(await deliveries()).toEqual({ a: 1500, b: 7, c: 0 });
  });

  it("is null for everyone when the call fails, and the drivers still load", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    counts = { data: null, error: { message: "FORBIDDEN" } };
    expect(await deliveries()).toEqual({ a: null, b: null, c: null });
  });
});
