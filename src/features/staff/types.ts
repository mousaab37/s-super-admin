export type StaffRole = "admin" | "support" | "accountant";

export interface StaffMember {
  id: string;
  full_name: string | null;
  username: string | null;
  phone: string | null;
  role: StaffRole;
  is_active: boolean;
  created_at: string;
  last_sign_in_at: string | null;
}
