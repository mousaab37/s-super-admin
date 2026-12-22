import { COMMON_RPC_ERROR_MESSAGES, mapRpcError, type RpcErrorMessages } from "../../../lib/http/rpcErrorMap";
import { supabase } from "../../../lib/supabase/client";
import type {
  AuditEntry,
  AuditFilterOptions,
  AuditFiltersQuery,
  AuditPage,
  DriverLogEntry,
  DriverLogQuery,
  LogPage,
  RestaurantLogEntry,
  RestaurantLogQuery,
  TimelineEvent,
} from "../types";

const LOAD_ERROR = "تعذّر تحميل السجل، حاول مرة أخرى";

export const AUDIT_RPC_ERRORS: RpcErrorMessages = [
  ["ORDER_NOT_FOUND", "لا يوجد طلب بهذا الرقم"],
  ...COMMON_RPC_ERROR_MESSAGES,
];

type Raw = Record<string, unknown>;

const str = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));
const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

function mapEntry(r: Raw): AuditEntry {
  return {
    id: String(r.id),
    created_at: String(r.created_at),
    actor_id: str(r.actor_id),
    actor_name: str(r.actor_name),
    actor_role: str(r.actor_role),
    action: String(r.action),
    entity_type: str(r.entity_type),
    entity_id: str(r.entity_id),
    entity_label: str(r.entity_label),
    reason: str(r.reason),
    before_data: obj(r.before_data),
    after_data: obj(r.after_data),
  };
}

export const auditApi = {
  async listAuditLog({ from, to, actor, action, search, page, pageSize }: AuditFiltersQuery): Promise<AuditPage> {
    const { data, error } = await supabase.rpc("admin_audit_log", {
      p_from: from || null,
      p_to: to || null,
      p_actor: actor || null,
      p_action: action || null,
      p_entity_type: null,
      p_search: search || null,
      p_limit: pageSize,
      p_offset: page * pageSize,
    });
    if (error) throw mapRpcError(error, AUDIT_RPC_ERRORS, LOAD_ERROR);
    const raws = (data ?? []) as Raw[];
    return { rows: raws.map(mapEntry), total: raws.length ? Number(raws[0].total_count ?? 0) : 0 };
  },

  async getAuditFilters(): Promise<AuditFilterOptions> {
    const { data, error } = await supabase.rpc("admin_audit_filters");
    if (error) throw mapRpcError(error, AUDIT_RPC_ERRORS, LOAD_ERROR);
    const d = (data ?? {}) as Raw;
    return {
      actors: ((d.actors ?? []) as Raw[]).map((a) => ({
        id: String(a.id),
        name: String(a.name ?? ""),
        role: str(a.role),
      })),
      actions: ((d.actions ?? []) as Raw[]).map((a) => ({
        action: String(a.action),
        count: Number(a.count ?? 0),
      })),
    };
  },

  async listDriverLog({ driver, from, to, page, pageSize }: DriverLogQuery): Promise<LogPage<DriverLogEntry>> {
    const { data, error } = await supabase.rpc("admin_driver_log", {
      p_driver: driver || null,
      p_from: from || null,
      p_to: to || null,
      p_limit: pageSize,
      p_offset: page * pageSize,
    });
    if (error) throw mapRpcError(error, AUDIT_RPC_ERRORS, LOAD_ERROR);
    const raws = (data ?? []) as Raw[];
    return {
      rows: raws.map((r) => ({
        at: String(r.at),
        driver_id: String(r.driver_id),
        driver_name: str(r.driver_name),
        event: String(r.event),
        order_id: str(r.order_id),
        order_number: str(r.order_number),
        details: obj(r.details) ?? {},
      })),
      total: raws.length ? Number(raws[0].total_count ?? 0) : 0,
    };
  },

  async listRestaurantLog({
    restaurant,
    from,
    to,
    page,
    pageSize,
  }: RestaurantLogQuery): Promise<LogPage<RestaurantLogEntry>> {
    const { data, error } = await supabase.rpc("admin_restaurant_log", {
      p_restaurant: restaurant || null,
      p_from: from || null,
      p_to: to || null,
      p_limit: pageSize,
      p_offset: page * pageSize,
    });
    if (error) throw mapRpcError(error, AUDIT_RPC_ERRORS, LOAD_ERROR);
    const raws = (data ?? []) as Raw[];
    return {
      rows: raws.map((r) => ({
        at: String(r.at),
        restaurant_id: String(r.restaurant_id),
        restaurant_name: str(r.restaurant_name),
        event: String(r.event),
        actor_id: str(r.actor_id),
        actor_name: str(r.actor_name),
        actor_role: str(r.actor_role),
        order_id: str(r.order_id),
        order_number: str(r.order_number),
        entity_label: str(r.entity_label),
        details: obj(r.details) ?? {},
      })),
      total: raws.length ? Number(raws[0].total_count ?? 0) : 0,
    };
  },

  async getOrderTimeline(orderNumber: string): Promise<TimelineEvent[]> {
    const { data, error } = await supabase.rpc("admin_order_timeline", {
      p_order_number: orderNumber.trim(),
    });
    if (error) throw mapRpcError(error, AUDIT_RPC_ERRORS, LOAD_ERROR);
    return ((data ?? []) as Raw[]).map((r) => ({
      at: String(r.at),
      kind: String(r.kind),
      event: String(r.event),
      actor_id: str(r.actor_id),
      actor_name: str(r.actor_name),
      actor_role: str(r.actor_role),
      details: obj(r.details) ?? {},
    }));
  },
};
