import type { PlatformOffer } from "../../../types";

/** وصف نطاق عرض المنصة للعرض في الجداول */
export function describePlatformScope(offer: PlatformOffer): string {
  if (offer.scope === "category") return `تصنيف: ${offer.categoryName ?? "غير معروف"}`;
  if (offer.scope === "restaurant") return `مطعم: ${offer.restaurantName ?? "غير معروف"}`;
  return "كل المنصة";
}
