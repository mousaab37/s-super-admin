import { supabase } from "../../../lib/supabase/client";

export const SOCIAL_PLATFORMS = [
  { id: "facebook", label: "فيسبوك" },
  { id: "instagram", label: "إنستغرام" },
  { id: "whatsapp", label: "واتساب" },
  { id: "telegram", label: "تيليجرام" },
  { id: "tiktok", label: "تيك توك" },
  { id: "x", label: "X (تويتر)" },
  { id: "youtube", label: "يوتيوب" },
  { id: "website", label: "الموقع الإلكتروني" },
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number]["id"];

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = Object.fromEntries(
  SOCIAL_PLATFORMS.map((p) => [p.id, p.label])
) as Record<SocialPlatform, string>;

export interface SocialLink {
  platform: SocialPlatform | "";
  url: string;
}

export const CONTACT_KEYS = {
  contactCustomer: "contact_info_customer",
  contactRestaurant: "contact_info_restaurant",
  contactDriver: "contact_info_driver",
  supportContactRestaurant: "support_contact_restaurant",
  supportContactDriver: "support_contact_driver",
  joinDriverUrl: "join_driver_url",
  joinRestaurantUrl: "join_restaurant_url",
  socialLinks: "social_links",
} as const;

export type ContactField = keyof typeof CONTACT_KEYS;

export interface ContactInfo {
  phone: string | null;
  email: string | null;
}

export type SupportContactType = "whatsapp" | "phone" | "form";

export interface SupportContact {
  type: SupportContactType;
  value: string;
}

export const SUPPORT_CONTACT_TYPE_LABELS: Record<SupportContactType, string> = {
  whatsapp: "واتساب",
  phone: "اتصال هاتفي",
  form: "نموذج (رابط)",
};

export interface ContactSettings {
  contactCustomer: ContactInfo;
  contactRestaurant: ContactInfo;
  contactDriver: ContactInfo;
  supportContactRestaurant: SupportContact | null;
  supportContactDriver: SupportContact | null;
  joinDriverUrl: string | null;
  joinRestaurantUrl: string | null;
  socialLinks: SocialLink[];
  updatedAt: string | null;
  updatedBy: string | null;
}

export type ContactChanges = Partial<Omit<ContactSettings, "updatedAt" | "updatedBy">>;

export interface FailedContactSetting {
  field: ContactField;
  error: any;
}

const EMPTY_INFO: ContactInfo = { phone: null, email: null };

const EMPTY: ContactSettings = {
  contactCustomer: EMPTY_INFO,
  contactRestaurant: EMPTY_INFO,
  contactDriver: EMPTY_INFO,
  supportContactRestaurant: null,
  supportContactDriver: null,
  joinDriverUrl: null,
  joinRestaurantUrl: null,
  socialLinks: [],
  updatedAt: null,
  updatedBy: null,
};

export const PHONE_PATTERN = /^\+963[0-9]{8,9}$/;
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const HTTPS_PATTERN = /^https:\/\/\S+$/;
export const URL_PATTERN = /^https?:\/\//i;

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

const parseInfo = (v: any): ContactInfo =>
  v && typeof v === "object" && !Array.isArray(v)
    ? { phone: str(v.phone), email: str(v.email) }
    : EMPTY_INFO;

const parseSupport = (v: any): SupportContact | null =>
  v && typeof v === "object" && Object.hasOwn(SUPPORT_CONTACT_TYPE_LABELS, v.type) && str(v.value)
    ? { type: v.type, value: v.value }
    : null;

export async function getContactSettings(): Promise<{ data: ContactSettings; error: any }> {
  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("key, value, updated_at, updated_by")
      .in("key", Object.values(CONTACT_KEYS));

    if (error || !data) return { data: EMPTY, error: error || new Error("no data") };

    const result: ContactSettings = { ...EMPTY };
    let latest: { updated_at: string | null; updated_by: string | null } | null = null;

    for (const row of data) {
      if (row.key === CONTACT_KEYS.contactCustomer) result.contactCustomer = parseInfo(row.value);
      else if (row.key === CONTACT_KEYS.contactRestaurant) result.contactRestaurant = parseInfo(row.value);
      else if (row.key === CONTACT_KEYS.contactDriver) result.contactDriver = parseInfo(row.value);
      else if (row.key === CONTACT_KEYS.supportContactRestaurant) {
        result.supportContactRestaurant = parseSupport(row.value);
      } else if (row.key === CONTACT_KEYS.supportContactDriver) {
        result.supportContactDriver = parseSupport(row.value);
      } else if (row.key === CONTACT_KEYS.joinDriverUrl) result.joinDriverUrl = str(row.value);
      else if (row.key === CONTACT_KEYS.joinRestaurantUrl) result.joinRestaurantUrl = str(row.value);
      else if (row.key === CONTACT_KEYS.socialLinks) {
        result.socialLinks = Array.isArray(row.value)
          ? row.value.map((l: any) => ({ platform: l?.platform ?? "", url: String(l?.url ?? "") }))
          : [];
      }
      if (
        row.updated_at &&
        (!latest?.updated_at || new Date(row.updated_at) > new Date(latest.updated_at))
      ) {
        latest = { updated_at: row.updated_at, updated_by: row.updated_by ?? null };
      }
    }
    result.updatedAt = latest?.updated_at ?? null;
    result.updatedBy = latest?.updated_by ?? null;
    return { data: result, error: null };
  } catch (err) {
    return { data: EMPTY, error: err };
  }
}

/** يحدّث المفاتيح المتغيّرة فقط بـ update (بلا upsert) */
export async function updateContactSettings(
  changes: ContactChanges,
  userId: string | null
): Promise<FailedContactSetting[]> {
  const fields = Object.keys(changes) as ContactField[];
  const results = await Promise.all(
    fields.map(async (field) => {
      const { data, error } = await supabase
        .from("app_settings")
        .update({
          value: changes[field] ?? null,
          updated_at: new Date().toISOString(),
          updated_by: userId,
        })
        .eq("key", CONTACT_KEYS[field])
        .select("key");
      if (error) return { field, error } as FailedContactSetting;
      if (!data || data.length === 0) {
        return { field, error: { code: "42501", message: "no row updated" } } as FailedContactSetting;
      }
      return null;
    })
  );
  return results.filter((r): r is FailedContactSetting => r !== null);
}

/** يحوّل خطأ الخادم إلى رسالة عربية */
export function contactErrorMessage(error: any): string {
  const msg: string = error?.message ?? "";
  if (msg.includes("INVALID_CONTACT_INFO")) return "الرقم يجب أن يكون بصيغة +963 والبريد بصيغة صحيحة.";
  if (msg.includes("INVALID_SUPPORT_CONTACT")) {
    return "وجهة الدعم غير صحيحة: رقم بصيغة +963 أو رابط يبدأ بـ https://.";
  }
  if (msg.includes("INVALID_JOIN_URL")) return "رابط الانضمام يجب أن يبدأ بـ https://.";
  if (msg.includes("INVALID_SOCIAL_LINKS")) return "منصة غير معروفة أو رابط لا يبدأ بـ http.";
  if (error?.code === "42501" || msg.includes("row-level security")) {
    return "ليست لديك صلاحية لهذه العملية.";
  }
  return "تعذّر الحفظ.";
}
