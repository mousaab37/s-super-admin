import { beforeEach, describe, expect, it, vi } from "vitest";
import { ordersApi } from "./ordersApi";

const db = vi.hoisted(() => ({ rpc: vi.fn(), or: vi.fn() }));
vi.mock("../../../lib/supabase/client", () => {
  const query: any = {
    select: () => query,
    in: () => query,
    order: () => query,
    range: () => query,
    or: (filter: string) => (db.or(filter), query),
    then: (resolve: (v: unknown) => unknown) => resolve({ data: [], count: 0, error: null }),
  };
  return { supabase: { rpc: db.rpc, from: () => query } };
});

const search = () => ordersApi.getOrderArchive({ search: "#1042", page: 1, pageSize: 10 });

describe("getOrderArchive search", () => {
  beforeEach(() => {
    db.rpc.mockReset();
    db.or.mockReset();
  });

  it.each([{ code: "42501" }, { code: "P0001", message: "FORBIDDEN" }])(
    "searches by order number alone without customers.view (%o)",
    async (error) => {
      db.rpc.mockResolvedValue({ data: null, error });
      await search();
      expect(db.or).toHaveBeenCalledWith('order_number.ilike."%1042%"');
    }
  );

  it("throws any other customer lookup failure", async () => {
    const error = { message: "Failed to fetch" };
    db.rpc.mockResolvedValue({ data: null, error });
    await expect(search()).rejects.toBe(error);
  });
});
