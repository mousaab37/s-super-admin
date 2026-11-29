import { supabase } from "../supabase/client";
import { toast } from "sonner";

export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
export const MAX_IMAGE_SIZE_MB = 2;

export interface ImageUploadResult {
  url: string;
  path: string;
}

/**
 * Validates that an image file does not exceed the mandatory 2MB limit.
 */
export function validateImageSize(file: File): {
  valid: boolean;
  error?: string;
  sizeMb: number;
  formattedSize: string;
} {
  const sizeMb = file.size / (1024 * 1024);
  const formattedSize =
    sizeMb < 1
      ? `${(file.size / 1024).toFixed(0)} KB`
      : `${sizeMb.toFixed(2)} MB`;

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      sizeMb,
      formattedSize,
      error: `حجم الصورة (${formattedSize}) يتجاوز الحد الأقصى المسموح به وهو ${MAX_IMAGE_SIZE_MB} ميغابايت. يرجى اختيار صورة أصغر.`,
    };
  }

  return {
    valid: true,
    sizeMb,
    formattedSize,
  };
}

/**
 * Resolves the accurate MIME content type, specially ensuring SVG images have image/svg+xml header.
 */
export function resolveImageContentType(file: File): string {
  if (file.type && file.type.length > 0 && file.type !== "application/octet-stream") {
    return file.type;
  }
  const name = file.name.toLowerCase();
  if (name.endsWith(".svg")) return "image/svg+xml";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

/**
 * Uploads a restaurant meal/item image. Enforces < 2MB limit.
 */
export async function uploadMenuItemImage(
  file: File,
  restaurantId: string
): Promise<ImageUploadResult> {
  const validation = validateImageSize(file);
  if (!validation.valid) {
    toast.error(validation.error!);
    throw new Error(validation.error);
  }

  const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
  const filePath = `restaurants/${restaurantId}/meals/${Date.now()}_${cleanName}`;
  const contentType = resolveImageContentType(file);

  try {
    const { data, error } = await supabase.storage
      .from("restaurant-images")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: true,
        contentType,
      });

    if (error) {
      console.warn("Storage upload error:", error);
      throw new Error("تعذّر رفع الصورة");
    }

    const { data: publicUrlData } = supabase.storage
      .from("restaurant-images")
      .getPublicUrl(data.path);

    return { url: publicUrlData.publicUrl, path: data.path };
  } catch (err) {
    console.warn("Storage upload exception:", err);
    throw new Error("تعذّر رفع الصورة");
  }
}

/**
 * Uploads a restaurant logo/cover image to Supabase Storage. Enforces < 2MB limit.
 */
export async function uploadRestaurantImage(
  file: File,
  restaurantId: string
): Promise<ImageUploadResult> {
  const validation = validateImageSize(file);
  if (!validation.valid) {
    toast.error(validation.error!);
    throw new Error(validation.error);
  }

  const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
  const filePath = `restaurants/${restaurantId}/profile/${Date.now()}_${cleanName}`;
  const contentType = resolveImageContentType(file);

  try {
    const { data, error } = await supabase.storage
      .from("restaurant-images")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: true,
        contentType,
      });

    if (error) {
      console.warn("Storage upload error:", error);
      throw new Error("تعذّر رفع الصورة");
    }

    const { data: publicUrlData } = supabase.storage
      .from("restaurant-images")
      .getPublicUrl(data.path);

    return { url: publicUrlData.publicUrl, path: data.path };
  } catch (err) {
    console.warn("Storage upload exception:", err);
    throw new Error("تعذّر رفع الصورة");
  }
}

/**
 * Uploads a category image or SVG icon. Enforces < 2MB limit.
 */
export async function uploadCategoryImage(
  file: File,
  categoryId: string = "general"
): Promise<ImageUploadResult> {
  const validation = validateImageSize(file);
  if (!validation.valid) {
    toast.error(validation.error!);
    throw new Error(validation.error);
  }

  const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
  const filePath = `${categoryId}/${Date.now()}_${cleanName}`;
  const contentType = resolveImageContentType(file);

  try {
    const { data, error } = await supabase.storage
      .from("category-images")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: true,
        contentType,
      });

    if (error) {
      console.warn("Storage upload error:", error);
      throw new Error("تعذّر رفع الصورة");
    }

    const { data: publicUrlData } = supabase.storage
      .from("category-images")
      .getPublicUrl(data.path);

    return { url: publicUrlData.publicUrl, path: data.path };
  } catch (err) {
    console.warn("Storage upload exception:", err);
    throw new Error("تعذّر رفع الصورة");
  }
}

/**
 * Uploads an offer banner image. Enforces < 2MB limit.
 */
export async function uploadOfferImage(
  file: File,
  offerId: string = "general"
): Promise<ImageUploadResult> {
  const validation = validateImageSize(file);
  if (!validation.valid) {
    toast.error(validation.error!);
    throw new Error(validation.error);
  }

  const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
  const filePath = `offers/${offerId}/${Date.now()}_${cleanName}`;
  const contentType = resolveImageContentType(file);

  try {
    const { data, error } = await supabase.storage
      .from("restaurant-images")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: true,
        contentType,
      });

    if (error) {
      console.warn("Storage upload error:", error);
      throw new Error("تعذّر رفع الصورة");
    }

    const { data: publicUrlData } = supabase.storage
      .from("restaurant-images")
      .getPublicUrl(data.path);

    return { url: publicUrlData.publicUrl, path: data.path };
  } catch (err) {
    console.warn("Storage upload exception:", err);
    throw new Error("تعذّر رفع الصورة");
  }
}
