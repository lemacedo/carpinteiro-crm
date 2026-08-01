CREATE TABLE leads (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE,
  spike_id TEXT NOT NULL,
  name_encrypted TEXT NOT NULL,
  contact_type TEXT NOT NULL CHECK (contact_type IN ('email', 'phone')),
  contact_encrypted TEXT NOT NULL,
  contact_hmac TEXT NOT NULL,
  consent_captured_at TEXT NOT NULL,
  consent_version INTEGER NOT NULL,
  attribution_json TEXT NOT NULL,
  page_version INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('new', 'contacted', 'qualified', 'discarded', 'deleted')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (spike_id, contact_hmac)
);

CREATE TABLE audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id TEXT NOT NULL REFERENCES leads(id),
  event_type TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX leads_spike_created_at ON leads (spike_id, created_at);
CREATE INDEX audit_events_lead_id ON audit_events (lead_id, created_at);
