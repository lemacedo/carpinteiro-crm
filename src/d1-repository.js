export function createD1Repository(database) {
  return {
    findByEventId: async (eventId) => database.prepare("SELECT id FROM leads WHERE event_id = ?").bind(eventId).first(),
    findByContact: async (spikeId, hmac) => database.prepare("SELECT id FROM leads WHERE spike_id = ? AND contact_hmac = ?").bind(spikeId, hmac).first(),
    insert: async (lead) => {
      try {
        const result = await database.prepare(`
          INSERT INTO leads (
            id, event_id, spike_id, name_encrypted, contact_type, contact_encrypted,
            contact_hmac, consent_captured_at, consent_version, attribution_json,
            page_version, state, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          lead.id, lead.eventId, lead.spikeId, lead.nameEncrypted, lead.contactType,
          lead.contactEncrypted, lead.contactHmac, lead.consentCapturedAt, lead.consentVersion,
          JSON.stringify(lead.attribution), lead.pageVersion, lead.state, lead.createdAt, lead.updatedAt
        ).run();
        if (!result.success) throw new Error("D1 insert failed");
      } catch (error) {
        if (/unique constraint/i.test(String(error.message))) error.code = "duplicate";
        throw error;
      }
    },
    addAudit: async (leadId, eventType, createdAt) => {
      await database.prepare("INSERT INTO audit_events (lead_id, event_type, created_at) VALUES (?, ?, ?)").bind(leadId, eventType, createdAt).run();
    }
  };
}
