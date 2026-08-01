import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createLeadHandler } from "../src/lead-service.js";
import { createSqliteRepository } from "../src/sqlite-repository.js";

const repository = createSqliteRepository(":memory:");
const handler = createLeadHandler({
  repository,
  config: {
    apiToken: "test-token",
    encryptionSecret: "test-encryption-secret",
    hmacSecret: "test-hmac-secret",
    allowedSpikes: "ritmo"
  }
});

after(() => repository.close());

const eventId = () => crypto.randomUUID();
const lead = (id = eventId()) => ({
  eventId: id,
  spikeId: "ritmo",
  name: "Ana Silva",
  contactType: "email",
  contact: `ana-${id}@example.com`,
  consent: { interestResearch: true, capturedAt: new Date().toISOString() },
  attribution: { utm_source: "meta", ignored: "secret" },
  pageVersion: 1
});

const post = (payload, { token = "test-token", idempotencyKey = payload.eventId } = {}) => handler(new Request("https://crm.example/v1/leads", {
  method: "POST",
  headers: {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
    "x-idempotency-key": idempotencyKey
  },
  body: JSON.stringify(payload)
}));

test("reports service health", async () => {
  const response = await handler(new Request("https://crm.example/health"));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { service: "carpinteiro-crm", status: "ok" });
});

test("requires authentication", async () => {
  const response = await post(lead(), { token: "wrong" });
  assert.equal(response.status, 401);
});

test("creates a lead without returning PII", async () => {
  const payload = lead();
  const response = await post(payload);
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.status, "created");
  assert.equal(JSON.stringify(body).includes("Ana"), false);
  assert.equal(JSON.stringify(body).includes("example.com"), false);
});

test("deduplicates retries by event id", async () => {
  const payload = lead();
  assert.equal((await post(payload)).status, 201);
  const retry = await post(payload);
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).duplicate, true);
});

test("deduplicates a normalized contact inside one spike", async () => {
  const first = lead();
  assert.equal((await post(first)).status, 201);
  const second = lead();
  second.contact = first.contact.toUpperCase();
  const response = await post(second);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).duplicate, true);
});

test("rejects invalid consent, contact and spike", async () => {
  const noConsent = lead();
  noConsent.consent.interestResearch = false;
  assert.equal((await post(noConsent)).status, 422);

  const invalidContact = lead();
  invalidContact.contact = "invalid";
  assert.equal((await post(invalidContact)).status, 422);

  const invalidSpike = lead();
  invalidSpike.spikeId = "unknown";
  assert.equal((await post(invalidSpike)).status, 422);
});

test("requires matching UUID idempotency", async () => {
  const payload = lead();
  const response = await post(payload, { idempotencyKey: eventId() });
  assert.equal(response.status, 422);
  assert.equal((await response.json()).error, "invalid_idempotency_key");
});
