import type { Restaurant } from "../../types";
import type { RestaurantFormData } from "./schemas/restaurantSchemas";

const PLAIN_FIELDS = [
  "restaurantName",
  "restaurantDescription",
  "address",
  "preparationTimeMinutes",
  "minimumOrder",
  "isOpen",
  "isActive",
] as const;
/** تحتاج restaurants.edit */
const EDITOR_FLAGS = ["isFeatured", "isFamiliarBrand", "priceMatches", "pickupEnabled"] as const;

/** The columns an edit may write: only what the user changed. Commission is never among them. */
export function buildRestaurantUpdates({
  original,
  data,
  dirty,
  uploadedLogoUrl,
  canEditRestaurant,
}: {
  original: Pick<Restaurant, "phone" | "logoUrl" | "thumbnailUrl">;
  data: RestaurantFormData;
  dirty: Partial<Record<keyof RestaurantFormData, boolean>>;
  uploadedLogoUrl?: string;
  canEditRestaurant: boolean;
}): Partial<Restaurant> {
  const fields = canEditRestaurant ? [...PLAIN_FIELDS, ...EDITOR_FLAGS] : PLAIN_FIELDS;
  const updates: Partial<Restaurant> = Object.fromEntries(
    fields.filter((f) => dirty[f]).map((f) => [f, data[f]])
  );

  if (dirty.categoryId && data.categoryId) updates.categoryId = data.categoryId;
  if (dirty.latitude || dirty.longitude) {
    updates.latitude = data.latitude;
    updates.longitude = data.longitude;
  }
  if (data.phone !== original.phone) updates.phone = data.phone;

  const oldLogo = original.logoUrl || "";
  const logo = uploadedLogoUrl ?? data.logoUrl ?? "";
  if (logo !== oldLogo) {
    updates.logoUrl = logo;
    if (!original.thumbnailUrl || original.thumbnailUrl === oldLogo) updates.thumbnailUrl = logo;
  }

  return updates;
}
