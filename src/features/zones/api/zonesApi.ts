import { supabase } from "../../../lib/supabase/client";
import { mapRpcError, type RpcErrorMessages } from "../../../lib/http/rpcErrorMap";
import type { PartMeta, Polygon, Zone } from "../types";
import { normalizePartMeta } from "../zoneColors";

const ZONE_ERRORS: RpcErrorMessages = [
  ["AREA_NAME_REQUIRED", "اكتب اسم المنطقة"],
  ["INVALID_AREA_PARTS", "كل جزء يحتاج 3 نقاط على الأقل"],
  ["PART_NAME_TOO_LONG", "اسم الجزء أطول من 60 حرفاً"],
  ["INVALID_PART_COLOR", "لون الجزء غير صالح"],
  ["INVALID_PART_META", "بيانات الأجزاء غير صالحة"],
];

const NO_PERMISSION = "ليست لديك صلاحية لهذه العملية.";
const COLUMNS = "id, city_name, parts, part_meta, is_active, created_at, updated_at";

function mapZone(r: Record<string, unknown>): Zone {
  const parts = Array.isArray(r.parts) ? (r.parts as Polygon[]) : [];
  return {
    id: String(r.id),
    name: String(r.city_name ?? ""),
    parts,
    partMeta: normalizePartMeta(r.part_meta, parts.length),
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at ?? ""),
    updatedAt: (r.updated_at as string | null) ?? null,
  };
}

function fail(error: unknown, fallback: string): Error {
  if ((error as { code?: string } | null)?.code === "42501") return new Error(NO_PERMISSION);
  return mapRpcError(error, ZONE_ERRORS, fallback);
}

export async function listZones(): Promise<Zone[]> {
  const { data, error } = await supabase
    .from("service_areas")
    .select(COLUMNS)
    .order("created_at", { ascending: true });
  if (error) throw fail(error, "تعذّر تحميل مناطق الخدمة");
  return (data ?? []).map((r) => mapZone(r as Record<string, unknown>));
}

export async function createZone(input: { name: string; parts: Polygon[]; partMeta: PartMeta[]; isActive: boolean }): Promise<Zone> {
  const { data, error } = await supabase
    .from("service_areas")
    .insert({ city_name: input.name.trim(), parts: input.parts, part_meta: input.partMeta, is_active: input.isActive })
    .select(COLUMNS)
    .single();
  if (error) throw fail(error, "تعذّر إنشاء المنطقة");
  return mapZone(data as Record<string, unknown>);
}

export type ZonePatch = { name?: string; geometry?: { parts: Polygon[]; partMeta: PartMeta[] }; isActive?: boolean };

export async function updateZone(id: string, patch: ZonePatch): Promise<void> {
  const body: Record<string, unknown> = {};
  if (patch.name !== undefined) body.city_name = patch.name.trim();
  if (patch.geometry !== undefined) {
    body.parts = patch.geometry.parts;
    body.part_meta = patch.geometry.partMeta;
  }
  if (patch.isActive !== undefined) body.is_active = patch.isActive;
  const { data, error } = await supabase.from("service_areas").update(body).eq("id", id).select("id");
  if (error) throw fail(error, "تعذّر حفظ المنطقة");
  if (!data || data.length === 0) throw new Error(NO_PERMISSION);
}

export async function deleteZone(id: string): Promise<void> {
  const { data, error } = await supabase.from("service_areas").delete().eq("id", id).select("id");
  if (error) throw fail(error, "تعذّر حذف المنطقة");
  if (!data || data.length === 0) throw new Error(NO_PERMISSION);
}
