import { createD1Repository } from "./d1-repository.js";
import { createLeadHandler } from "./lead-service.js";

export default {
  async fetch(request, env) {
    const handler = createLeadHandler({
      repository: createD1Repository(env.DB),
      config: {
        apiToken: env.CRM_API_TOKEN,
        encryptionSecret: env.CRM_ENCRYPTION_SECRET,
        hmacSecret: env.CRM_HMAC_SECRET,
        allowedSpikes: env.CRM_ALLOWED_SPIKES
      }
    });
    try {
      return await handler(request);
    } catch {
      return new Response(JSON.stringify({ error: "internal_error" }), {
        status: 500,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
      });
    }
  }
};
