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
  restaurant_name: string | null;
  category: TicketCategory;
  subject: string;
  body: string;
  status: TicketStatus;
  related_order_id: string | null;
  related_order_number: string | number | null;
  reported_restaurant_id: string | null;
  reported_restaurant_name: string | null;
  message_count: number;
  created_at: string;
  last_message_at: string | null;
  total_count: number;
}

export interface SupportMessage {
  id: string;
  body: string;
  is_staff: boolean;
  created_at: string;
  authorName: string | null;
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
  ["REPLY_REQUIRED", "اكتب الرد"],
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

  async getTicketMessages(ticketId: string): Promise<SupportMessage[]> {
    const withAuthor = await supabase
      .from("support_ticket_messages")
      .select("id, body, is_staff, created_at, author:profiles!support_ticket_messages_author_id_fkey(full_name)")
      .eq("ticket_id", ticketId)
      .order("created_at");
    if (!withAuthor.error) {
      return (withAuthor.data ?? []).map((m) => {
        const author = m.author as { full_name?: string | null } | { full_name?: string | null }[] | null;
        const name = Array.isArray(author) ? author[0]?.full_name : author?.full_name;
        return {
          id: m.id as string,
          body: m.body as string,
          is_staff: Boolean(m.is_staff),
          created_at: m.created_at as string,
          authorName: name ?? null,
        };
      });
    }
    const plain = await supabase
      .from("support_ticket_messages")
      .select("id, body, is_staff, created_at")
      .eq("ticket_id", ticketId)
      .order("created_at");
    if (plain.error) throw mapRpcError(plain.error, SUPPORT_ERRORS, "تعذّر تحميل المحادثة");
    return (plain.data ?? []).map((m) => ({
      id: m.id as string,
      body: m.body as string,
      is_staff: Boolean(m.is_staff),
      created_at: m.created_at as string,
      authorName: null,
    }));
  },

  async replyTicket(ticketId: string, body: string): Promise<void> {
    const { error } = await supabase.rpc("reply_support_ticket", { p_ticket_id: ticketId, p_body: body });
    if (error) throw mapRpcError(error, SUPPORT_ERRORS, "تعذّر إرسال الرد");
  },

  async setTicketStatus(ticketId: string, status: TicketStatus): Promise<void> {
    const { error } = await supabase.rpc("admin_set_ticket_status", { p_ticket_id: ticketId, p_status: status });
    if (error) throw mapRpcError(error, SUPPORT_ERRORS, "تعذّر تغيير الحالة");
  },
};
