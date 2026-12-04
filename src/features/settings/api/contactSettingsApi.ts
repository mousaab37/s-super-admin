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
  supportEmail: "support_email",
  supportPhones: "support_phones",
  socialLinks: "social_links",
} as const;

export type ContactField = keyof typeof CONTACT_KEYS;

export interface ContactSettings {
  supportEmail: string | null;
  supportPhones: string[];
  socialLinks: SocialLink[];
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface ContactChanges {
  supportEmail?: string | null;
  supportPhones?: string[];
  socialLinks?: SocialLink[];
}

export interface FailedContactSetting {
  field: ContactField;
  error: any;
}

const EMPTY: ContactSettings = {
  supportEmail: null,
  supportPhones: [],
  socialLinks: [],
  updatedAt: null,
  updatedBy: null,
};

export const PHONE_PATTERN = /^\+963[0-9]{8,9}$/;
export const URL_PATTERN = /^https?:\/\//i;

export async function getContactSettings(): Promise<{ data: ContactSettings; error: any }> {
  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("key, value, updated_at, updated_by")
      .in("key", Object.values(CONTACT_KEYS));

    if (error || !data) return { data: EMPTY, error: error || new Error("no data") };

    const result: ContactSettings = { ...EMPTY, supportPhones: [], socialLinks: [] };
    let latest: { updated_at: string | null; updated_by: string | null } | null = null;

    for (const row of data) {
      if (row.key === CONTACT_KEYS.supportEmail) {
        result.supportEmail = typeof row.value === "string" && row.value ? row.value : null;
      } else if (row.key === CONTACT_KEYS.supportPhones) {
        result.supportPhones = Array.isArray(row.value) ? row.value.map(String) : [];
      } else if (row.key === CONTACT_KEYS.socialLinks) {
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
  if (msg.includes("INVALID_SUPPORT_EMAIL")) return "صيغة بريد الدعم غير صحيحة.";
  if (msg.includes("INVALID_SUPPORT_PHONES")) return "أحد أرقام الدعم ليس بصيغة +963.";
  if (msg.includes("INVALID_SOCIAL_LINKS")) return "منصة غير معروفة أو رابط لا يبدأ بـ http.";
  if (error?.code === "42501" || msg.includes("row-level security")) {
    return "ليست لديك صلاحية لهذه العملية.";
  }
  return "تعذّر الحفظ.";
}
