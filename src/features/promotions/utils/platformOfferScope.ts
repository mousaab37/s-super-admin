import type { PlatformOfferScope } from "../../../types";

/** نطاق موحّد لعروض وكوبونات المنصة والتوصيل (يُنشأ من أحد الأعمدة الثلاثة أو كل المنصة) */
export interface ScopeValue {
  scope: PlatformOfferScope;
  categoryId: string;
  restaurantIds: string[];
  areaIds: string[];
}

export const EMPTY_SCOPE: ScopeValue = { scope: "all", categoryId: "", restaurantIds: [], areaIds: [] };

interface ScopeColumns {
  categoryId?: string | null;
  restaurantIds?: string[] | null;
  areaIds?: string[] | null;
}

/** يستنتج النطاق من الأعمدة (الكوبونات بلا عمود scope، والعروض متسقة مع قيودها) */
export function scopeOf(c: ScopeColumns): ScopeValue {
  const scope = c.categoryId ? "category" : c.restaurantIds?.length ? "restaurants" : c.areaIds?.length ? "areas" : "all";
  return { scope, categoryId: c.categoryId ?? "", restaurantIds: c.restaurantIds ?? [], areaIds: c.areaIds ?? [] };
}

/** رسالة الخطأ إن كان النطاق ناقصاً */
export function scopeError(v: ScopeValue): string | null {
  if (v.scope === "category" && !v.categoryId) return "يرجى اختيار التصنيف";
  if (v.scope === "restaurants" && v.restaurantIds.length === 0) return "يرجى اختيار مطعم واحد على الأقل";
  if (v.scope === "areas" && v.areaIds.length === 0) return "يرجى اختيار منطقة واحدة على الأقل";
  return null;
}

/** أعمدة الخادم: العمود غير المختار null */
export function scopeToColumns(v: ScopeValue) {
  return {
    scope: v.scope,
    categoryId: v.scope === "category" ? v.categoryId : null,
    restaurantIds: v.scope === "restaurants" ? v.restaurantIds : null,
    areaIds: v.scope === "areas" ? v.areaIds : null,
  };
}

interface Named {
  id: string;
  name: string;
}

const nameOf = (list: Named[], id: string) => list.find((x) => x.id === id)?.name ?? "—";

/** وصف النطاق للجداول */
export function describeScope(
  v: ScopeValue,
  names: { categories: Named[]; restaurants: Named[]; areas: Named[] }
): string {
  if (v.scope === "category") return `تصنيف: ${nameOf(names.categories, v.categoryId)}`;
  if (v.scope === "restaurants") {
    if (v.restaurantIds.length === 1) return `مطعم: ${nameOf(names.restaurants, v.restaurantIds[0])}`;
    return `مطاعم: ${v.restaurantIds.length}`;
  }
  if (v.scope === "areas") {
    const n = v.areaIds.map((id) => nameOf(names.areas, id));
    return `مناطق: ${n.length > 2 ? `${n.slice(0, 2).join("، ")} +${n.length - 2}` : n.join("، ")}`;
  }
  return "كل المنصة";
}
