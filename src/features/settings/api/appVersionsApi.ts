import { supabase } from "../../../lib/supabase/client";

export type VersionApp = "customer" | "restaurant" | "driver";
export type VersionPlatform = "android" | "ios";

export const VERSION_APPS: { id: VersionApp; label: string }[] = [
  { id: "customer", label: "تطبيق الزبون" },
  { id: "restaurant", label: "تطبيق المطعم" },
  { id: "driver", label: "تطبيق الكابتن" },
];

export const VERSION_PLATFORMS: { id: VersionPlatform; label: string }[] = [
  { id: "android", label: "Android" },
  { id: "ios", label: "iOS" },
];

export interface AppVersion {
  app: VersionApp;
  platform: VersionPlatform;
  minVersion: string;
  latestVersion: string;
  updateMessage: string;
  storeUrl: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface AppVersionPatch {
  minVersion?: string;
  latestVersion?: string;
  updateMessage?: string;
  storeUrl?: string | null;
}

export const VERSION_PATTERN = /^[0-9]+(\.[0-9]+){0,3}$/;

/** يقارن إصدارين رقمياً بعد إكمالهما بأصفار إلى 4 أجزاء. سالب: a<b، صفر: متساويان */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 4; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export async function getAppVersions(): Promise<{ data: AppVersion[]; error: any }> {
  try {
    const { data, error } = await supabase
      .from("app_versions")
      .select("app, platform, min_version, latest_version, update_message, store_url, updated_at, updated_by");
    if (error || !data) return { data: [], error: error || new Error("no data") };
    return {
      data: data.map((r: any) => ({
        app: r.app,
        platform: r.platform,
        minVersion: r.min_version,
        latestVersion: r.latest_version,
        updateMessage: r.update_message,
        storeUrl: r.store_url ?? null,
        updatedAt: r.updated_at ?? null,
        updatedBy: r.updated_by ?? null,
      })),
      error: null,
    };
  } catch (err) {
    return { data: [], error: err };
  }
}

/** يحدّث صفاً واحداً. updated_at/updated_by يملؤهما الخادم */
export async function updateAppVersion(
  app: VersionApp,
  platform: VersionPlatform,
  patch: AppVersionPatch
): Promise<{ error: any }> {
  const body: Record<string, unknown> = {};
  if (patch.minVersion !== undefined) body.min_version = patch.minVersion;
  if (patch.latestVersion !== undefined) body.latest_version = patch.latestVersion;
  if (patch.updateMessage !== undefined) body.update_message = patch.updateMessage;
  if (patch.storeUrl !== undefined) body.store_url = patch.storeUrl;

  const { data, error } = await supabase
    .from("app_versions")
    .update(body)
    .eq("app", app)
    .eq("platform", platform)
    .select("app");
  if (error) return { error };
  if (!data || data.length === 0) {
    return { error: { code: "42501", message: "no row updated" } };
  }
  return { error: null };
}

export function versionErrorMessage(error: any): string {
  const msg: string = error?.message ?? "";
  if (msg.includes("app_versions_min_le_latest")) {
    return "أقل إصدار مسموح لا يمكن أن يكون أكبر من أحدث إصدار.";
  }
  if (error?.code === "42501" || msg.includes("row-level security")) {
    return "ليست لديك صلاحية لهذه العملية.";
  }
  return "تعذّر الحفظ.";
}
