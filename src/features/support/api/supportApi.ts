import { supabase } from "../../../lib/supabase/client";
import { COMMON_RPC_ERROR_MESSAGES, mapRpcError, type RpcErrorMessages } from "../../../lib/http/rpcErrorMap";
import type { TicketCategory, TicketSenderType, TicketStatus } from "../labels";

export interface SupportTicket {
  id: string;
  ticket_number: number | string;
  sender_id: string;
  sender_type: TicketSenderType;
  sender_name: string | null;
  sender_phone: string | null;
  /** الرقم الذي كتبه المرسل في النموذج */
  contact_phone: string | null;
  restaurant_name: string | null;
  category: TicketCategory;
  /** null في الرسائل الجديدة؛ موجود فقط في بلاغات المطاعم القديمة */
  subject: string | null;
  body: string;
  status: TicketStatus;
  related_order_id: string | null;
  related_order_number: string | number | null;
  reported_restaurant_id: string | null;
  reported_restaurant_name: string | null;
  created_at: string;
  total_count: number;
}

export interface TicketFilters {
  status: string;
  sender: string;
  /** ISO، شامل */
  from: string;
  /** ISO، غير شامل */
  to: string;
  search: string;
  page: number;
  pageSize: number;
}

const SUPPORT_ERRORS: RpcErrorMessages = [
  ["TICKET_NOT_FOUND", "التذكرة غير موجودة"],
  ["INVALID_STATUS", "حالة غير صالحة"],
  ...COMMON_RPC_ERROR_MESSAGES,
];

export const supportApi = {
  async listTickets(f: TicketFilters): Promise<{ rows: SupportTicket[]; total: number }> {
    const { data, error } = await supabase.rpc("admin_support_tickets", {
      p_status: f.status || null,
      p_sender_type: f.sender || null,
      p_from: f.from || null,
      p_to: f.to || null,
      p_search: f.search.trim() || null,
      p_limit: f.pageSize,
      p_offset: f.page * f.pageSize,
    });
    if (error) throw mapRpcError(error, SUPPORT_ERRORS, "تعذّر تحميل التذاكر");
    const rows = (data ?? []) as SupportTicket[];
    return { rows, total: rows[0]?.total_count ?? 0 };
  },

  async setTicketStatus(ticketId: string, status: TicketStatus): Promise<void> {
    const { error } = await supabase.rpc("admin_set_ticket_status", { p_ticket_id: ticketId, p_status: status });
    if (error) throw mapRpcError(error, SUPPORT_ERRORS, "تعذّر تغيير الحالة");
  },
};
