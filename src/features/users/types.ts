export interface RefusalCustomer {
  user_id: string;
  full_name: string | null;
  phone: string | null;
  delivery_refusals: number;
  ordering_blocked_at: string | null;
  ordering_block_reason: string | null;
  last_refusal_at: string | null;
}
