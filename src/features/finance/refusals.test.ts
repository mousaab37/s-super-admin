import { beforeEach, describe, expect, it, vi } from "vitest";
import { ledgerApi } from "./api/ledgerApi";

const { rpc, from } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("../../lib/supabase/client", () => ({ supabase: { rpc, from } }));

beforeEach(() => {
  rpc.mockReset();
  from.mockReset();
});

describe("تعويضات رفض الاستلام", () => {
  it("تجلب غير المُراجَعة فقط، والمبلغ = دفعة المطعم + مستحق الكابتن", async () => {
    const query: any = { select: vi.fn(() => query), eq: vi.fn(() => query), is: vi.fn(() => query) };
    query.order = vi.fn().mockResolvedValue({
      data: [
        {
          id: "o1", order_number: "AAA1", cancel_reason: "لا يرد", updated_at: "2027-01-01T10:00:00Z",
          pickup_payment_amount: "3990.00", driver_payout_amount: "360.0000", driver: { full_name: "سامر", phone: null },
        },
      ],
      error: null,
    });
    from.mockReturnValue(query);

    const [row] = await ledgerApi.listPendingRefusals();
    expect(query.eq).toHaveBeenCalledWith("failure_reason", "customer_refused");
    expect(query.is).toHaveBeenCalledWith("refusal_reviewed_at", null);
    expect(row).toMatchObject({ id: "o1", driver_name: "سامر", amount: 4350 });
  });

  it("ترسل القرار إلى الخادم", async () => {
    rpc.mockResolvedValue({ error: null });
    await ledgerApi.reviewRefusal({ orderId: "o1", approve: false, reason: "العنوان صحيح" });
    expect(rpc).toHaveBeenCalledWith("admin_review_refusal", {
      p_order_id: "o1", p_approve: false, p_reason: "العنوان صحيح",
    });
  });

  it("المراجعة الثانية برسالة عربية", async () => {
    rpc.mockResolvedValue({ error: { message: "ALREADY_CONFIRMED" } });
    await expect(ledgerApi.reviewRefusal({ orderId: "o1", approve: true })).rejects.toThrow("تمت مراجعة هذا التعويض من قبل");
  });
});
