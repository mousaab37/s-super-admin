export type TicketStatus = "new" | "in_progress" | "answered" | "closed";
export type TicketSenderType = "customer" | "restaurant" | "driver";
export type TicketCategory = "order" | "payment" | "account" | "app" | "restaurant_report" | "other";

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  new: "جديدة",
  in_progress: "قيد المعالجة",
  answered: "تم التواصل",
  closed: "مغلقة",
};

export const TICKET_STATUS_CLASSES: Record<TicketStatus, string> = {
  new: "bg-orange-100 text-orange-800 border-orange-200",
  in_progress: "bg-blue-100 text-blue-800 border-blue-200",
  answered: "bg-green-100 text-green-800 border-green-200",
  closed: "bg-muted text-muted-foreground border-border",
};

export const TICKET_SENDER_LABELS: Record<TicketSenderType, string> = {
  customer: "زبون",
  restaurant: "مطعم",
  driver: "كابتن",
};

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  order: "طلب",
  payment: "دفع",
  account: "حساب",
  app: "التطبيق",
  restaurant_report: "بلاغ عن مطعم",
  other: "أخرى",
};

export const TICKET_STATUSES = Object.keys(TICKET_STATUS_LABELS) as TicketStatus[];
export const TICKET_SENDERS = Object.keys(TICKET_SENDER_LABELS) as TicketSenderType[];

export const ticketStatusLabel = (s: string) => TICKET_STATUS_LABELS[s as TicketStatus] ?? s;
export const ticketSenderLabel = (s: string) => TICKET_SENDER_LABELS[s as TicketSenderType] ?? s;
export const ticketCategoryLabel = (s: string) => TICKET_CATEGORY_LABELS[s as TicketCategory] ?? s;
