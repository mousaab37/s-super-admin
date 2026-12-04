export type CustomerFilter = "all" | "blocked" | "refusals";

export interface CustomerRow {
  id: string;
  full_name: string | null;
  phone: string | null;
  created_at: string;
  orders_count: number;
  delivered_count: number;
  delivered_total: number;
  last_order_at: string | null;
  delivery_refusals: number;
  ordering_blocked_at: string | null;
  ordering_block_reason: string | null;
  ordering_blocked_by: string | null;
  blocked_by_name: string | null;
}

export interface CustomersPage {
  rows: CustomerRow[];
  total: number;
}

export interface CustomerAddress {
  id: string;
  label: string | null;
  address: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  is_default: boolean;
}

export interface CustomerOrder {
  id: string;
  order_number: string | null;
  created_at: string;
  status: string;
  restaurant_name: string | null;
  amount: number;
  failure_reason: string | null;
}

export interface CustomerDetail {
  id: string;
  full_name: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  created_at: string;
  delivery_refusals: number;
  ordering_blocked_at: string | null;
  ordering_block_reason: string | null;
  ordering_blocked_by: string | null;
  blocked_by_name: string | null;
  addresses: CustomerAddress[];
  orders: CustomerOrder[];
}

export interface CustomersQuery {
  search: string;
  filter: CustomerFilter;
  page: number;
  pageSize: number;
}
