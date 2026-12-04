import { formatDate } from "../../lib/utils";
import type { OrderingStatus } from "./api/orderingApi";
import { REASON_LABELS } from "./api/orderingApi";

/** «حتى <الوقت بدمشق>» أو «حتى يُعاد التشغيل» */
export const untilText = (s: OrderingStatus): string =>
  s.resume_at ? `حتى ${formatDate(s.resume_at)}` : "حتى يُعاد التشغيل";

export const reasonText = (s: OrderingStatus): string =>
  s.reason ? (REASON_LABELS[s.reason] ?? s.reason) : "";
