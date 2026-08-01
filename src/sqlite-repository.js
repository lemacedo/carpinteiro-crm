import { DatabaseSync } from "node:sqlite";

export function createSqliteRepository(filename) {
  const database = new DatabaseSync(filename);
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS leads (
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
    CREATE TABLE IF NOT EXISTS audit_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id TEXT NOT NULL REFERENCES leads(id),
      event_type TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  return {
    findByEventId: async (eventId) => database.prepare("SELECT id FROM leads WHERE event_id = ?").get(eventId),
    findByContact: async (spikeId, hmac) => database.prepare("SELECT id FROM leads WHERE spike_id = ? AND contact_hmac = ?").get(spikeId, hmac),
    insert: async (lead) => {
      try {
        database.prepare(`
          INSERT INTO leads (
            id, event_id, spike_id, name_encrypted, contact_type, contact_encrypted,
            contact_hmac, consent_captured_at, consent_version, attribution_json,
            page_version, state, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          lead.id, lead.eventId, lead.spikeId, lead.nameEncrypted, lead.contactType,
          lead.contactEncrypted, lead.contactHmac, lead.consentCapturedAt, lead.consentVersion,
          JSON.stringify(lead.attribution), lead.pageVersion, lead.state, lead.createdAt, lead.updatedAt
        );
      } catch (error) {
        if (String(error.message).includes("UNIQUE constraint failed")) error.code = "duplicate";
        throw error;
      }
    },
    addAudit: async (leadId, eventType, createdAt) => {
      database.prepare("INSERT INTO audit_events (lead_id, event_type, created_at) VALUES (?, ?, ?)").run(leadId, eventType, createdAt);
    },
    close: () => database.close()
  };
}
