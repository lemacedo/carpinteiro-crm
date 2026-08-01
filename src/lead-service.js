const encoder = new TextEncoder();

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  }
});

const toBase64 = (bytes) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const normalizeName = (value) => {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  return name.length >= 2 && name.length <= 80 && !/[\u0000-\u001f\u007f]/.test(name) ? name : null;
};

const normalizeEmail = (value) => {
  const email = String(value ?? "").trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
};

const normalizePhone = (value) => {
  const raw = String(value ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return `+55${digits}`;
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) return `+${digits}`;
  if (raw.startsWith("+") && digits.length >= 10 && digits.length <= 15) return `+${digits}`;
  return null;
};

const normalizeContact = (type, value) => {
  if (type === "email") return normalizeEmail(value);
  if (type === "phone" || type === "whatsapp") return normalizePhone(value);
  return null;
};

const validId = (value) => /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(String(value ?? ""));
const validUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value ?? ""));

async function deriveKey(secret, usage) {
  const material = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  const algorithm = usage.name === "HMAC" ? { name: "HMAC", hash: "SHA-256" } : usage.name;
  return crypto.subtle.importKey("raw", material, algorithm, false, usage.usages);
}

async function encrypt(value, secret) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(secret, { name: "AES-GCM", usages: ["encrypt"] });
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(value));
  return `${toBase64(iv)}.${toBase64(new Uint8Array(ciphertext))}`;
}

async function digestContact(spikeId, contact, secret) {
  const key = await deriveKey(secret, { name: "HMAC", usages: ["sign"] });
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${spikeId}\u0000${contact}`));
  return toBase64(new Uint8Array(signature));
}

async function authorized(request, expectedToken) {
  const received = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!expectedToken || !received) return false;
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(received)),
    crypto.subtle.digest("SHA-256", encoder.encode(expectedToken))
  ]);
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let difference = left.length ^ right.length;
  for (let index = 0; index < Math.min(left.length, right.length); index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

const allowedSpike = (spikeId, configured) => {
  if (!validId(spikeId)) return false;
  const allowlist = String(configured ?? "").split(",").map((item) => item.trim()).filter(Boolean);
  return allowlist.length > 0 && allowlist.includes(spikeId);
};

const cleanAttribution = (value = {}) => {
  const result = {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const item = String(value?.[key] ?? "").trim();
    if (item) result[key] = item.slice(0, 200);
  }
  return result;
};

export function createLeadHandler({ repository, config }) {
  return async function handle(request) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ service: "carpinteiro-crm", status: "ok" });
    }

    if (request.method !== "POST" || url.pathname !== "/v1/leads") return json({ error: "not_found" }, 404);
    if (!config.apiToken || !config.encryptionSecret || !config.hmacSecret || !config.allowedSpikes) {
      return json({ error: "service_unavailable" }, 503);
    }
    if (!await authorized(request, config.apiToken)) return json({ error: "unauthorized" }, 401);
    if (!request.headers.get("content-type")?.includes("application/json")) return json({ error: "unsupported_media_type" }, 415);

    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > 16_384) return json({ error: "payload_too_large" }, 413);

    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: "invalid_json" }, 400);
    }

    const idempotencyKey = request.headers.get("x-idempotency-key") ?? "";
    if (!validUuid(idempotencyKey) || payload.eventId !== idempotencyKey) {
      return json({ error: "invalid_idempotency_key" }, 422);
    }

    const existingEvent = await repository.findByEventId(idempotencyKey);
    if (existingEvent) return json({ id: existingEvent.id, status: "duplicate", duplicate: true });

    const spikeId = String(payload.spikeId ?? "");
    const name = normalizeName(payload.name);
    const contactType = payload.contactType === "whatsapp" ? "phone" : payload.contactType;
    const contact = normalizeContact(payload.contactType, payload.contact);
    const capturedAt = new Date(payload.consent?.capturedAt ?? "");
    const consentValid = payload.consent?.interestResearch === true && !Number.isNaN(capturedAt.valueOf());

    if (!allowedSpike(spikeId, config.allowedSpikes)) return json({ error: "invalid_spike" }, 422);
    if (!name) return json({ error: "invalid_name" }, 422);
    if (!contact) return json({ error: "invalid_contact" }, 422);
    if (!consentValid) return json({ error: "consent_required" }, 422);

    const contactHmac = await digestContact(spikeId, contact, config.hmacSecret);
    const existingContact = await repository.findByContact(spikeId, contactHmac);
    if (existingContact) {
      await repository.addAudit(existingContact.id, "lead.duplicate", new Date().toISOString());
      return json({ id: existingContact.id, status: "duplicate", duplicate: true });
    }

    const now = new Date().toISOString();
    const lead = {
      id: crypto.randomUUID(),
      eventId: idempotencyKey,
      spikeId,
      nameEncrypted: await encrypt(name, config.encryptionSecret),
      contactType,
      contactEncrypted: await encrypt(contact, config.encryptionSecret),
      contactHmac,
      consentCapturedAt: capturedAt.toISOString(),
      consentVersion: 1,
      attribution: cleanAttribution(payload.attribution),
      pageVersion: Number.isInteger(payload.pageVersion) ? payload.pageVersion : 1,
      state: "new",
      createdAt: now,
      updatedAt: now
    };

    try {
      await repository.insert(lead);
    } catch (error) {
      if (error?.code === "duplicate") {
        const duplicate = await repository.findByContact(spikeId, contactHmac) ?? await repository.findByEventId(idempotencyKey);
        return json({ id: duplicate?.id, status: "duplicate", duplicate: true });
      }
      throw error;
    }
    await repository.addAudit(lead.id, "lead.created", now);
    return json({ id: lead.id, status: "created", duplicate: false }, 201);
  };
}

export const internals = { normalizeName, normalizeEmail, normalizePhone, cleanAttribution };
