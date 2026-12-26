import { describe, expect, it } from "vitest";
import { mapOrderRpcError } from "./errors";

describe("mapOrderRpcError", () => {
  it("يعرض رسالة عربية لقفل الطلب الموصَّل ولتأكيد الدفع قبل التوصيل", () => {
    expect(mapOrderRpcError({ message: "ORDER_DELIVERED_LOCKED" })).toBe("تم توصيل هذا الطلب، فلا يمكن تغيير حالته");
    expect(mapOrderRpcError({ message: "ORDER_NOT_DELIVERED" })).toBe("لا يمكن تأكيد التحصيل قبل توصيل الطلب");
  });
});
