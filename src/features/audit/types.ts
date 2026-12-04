export interface AuditFiltersQuery {
  from: string;
  to: string;
  actor: string;
  action: string;
  page: number;
  pageSize: number;
}

export interface AuditEntry {
  id: string;
  created_at: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  entity_label: string | null;
  reason: string | null;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
}

export interface AuditPage {
  rows: AuditEntry[];
  total: number;
}

export interface AuditActorOption {
  id: string;
  name: string;
  role: string | null;
}

export interface AuditActionOption {
  action: string;
  count: number;
}

export interface AuditFilterOptions {
  actors: AuditActorOption[];
  actions: AuditActionOption[];
}

export interface TimelineEvent {
  at: string;
  kind: string;
  event: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: string | null;
  details: Record<string, unknown>;
}
