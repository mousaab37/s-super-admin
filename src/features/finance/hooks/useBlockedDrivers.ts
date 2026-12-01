import { useMemo } from "react";
import { useAuthStore } from "../../../store/authStore";
import { useDebtOverview } from "./useLedger";

/** معرّفات الكباتن الموقوفين عن التوزيع الآلي بسبب الدين (للأدمن فقط، من نفس استعلام المتأخرين). */
export function useBlockedDriverIds(): ReadonlySet<string> {
  const role = useAuthStore((s) => s.user?.role);
  const { data } = useDebtOverview(role === "admin" || role === "super_admin");
  return useMemo(
    () =>
      new Set(
        (data ?? [])
          .filter((row) => row.account_type === "driver" && row.dispatch_blocked)
          .map((row) => row.account_id),
      ),
    [data],
  );
}
