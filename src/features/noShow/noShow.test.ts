import { beforeEach, describe, expect, it, vi } from "vitest";
import { confirmNoShowText, endsWithOrderNumber } from "./noShowText";
import { noShowApi } from "./noShowApi";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../lib/supabase/client", () => ({ supabase: { rpc } }));

beforeEach(() => rpc.mockReset());

describe("confirmNoShowText", () => {
  it("تحت الحد: العدد بلا ذكر المنع", () => {
    expect(confirmNoShowText(0, 2)).toBe("ستصبح مخالفات هذا الزبون 1 من 2.");
  });

  it("عند الحد: يذكر المنع", () => {
    expect(confirmNoShowText(1, 2)).toBe("ستصبح مخالفات هذا الزبون 2 من 2، وسيُمنع من الطلب.");
  });

  it("الحد 0 أو تعذّرت قراءته: بلا حد ولا منع", () => {
    expect(confirmNoShowText(4, 0)).toBe("ستصبح مخالفات هذا الزبون 5.");
    expect(confirmNoShowText(4, null)).toBe("ستصبح مخالفات هذا الزبون 5.");
  });

  it("تعذّرت قراءة عدد المخالفات: لا تخمين", () => {
    expect(confirmNoShowText(null, 2)).toBe("ستزيد مخالفات هذا الزبون بواحدة.");
  });
});

describe("endsWithOrderNumber", () => {
  it("يطابق الرقم في آخر النص فقط", () => {
    expect(endsWithOrderNumber("تعويض ABC123", "ABC123")).toBe(true);
    expect(endsWithOrderNumber("تعويض ABC123 ", "ABC123")).toBe(true);
    expect(endsWithOrderNumber("ABC123 تعويض", "ABC123")).toBe(false);
    expect(endsWithOrderNumber(null, "ABC123")).toBe(false);
  });
});

describe("noShowApi.confirm", () => {
  it("ضغطتان سريعتان ترسلان طلباً واحداً، ثم يُسمح من جديد", async () => {
    rpc.mockResolvedValue({ error: null });
    await Promise.all([noShowApi.confirm("o1", "سبب"), noShowApi.confirm("o1", "سبب")]);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("admin_confirm_no_show", { p_order_id: "o1", p_reason: "سبب" });

    await noShowApi.confirm("o1", "سبب");
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("ALREADY_CONFIRMED برسالة عربية", async () => {
    rpc.mockResolvedValue({ error: { message: "ALREADY_CONFIRMED" } });
    await expect(noShowApi.confirm("o1", "سبب")).rejects.toThrow("أكّدها موظف آخر");
  });
});
