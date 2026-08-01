import { createServer } from "node:http";
import { createLeadHandler } from "./lead-service.js";
import { createSqliteRepository } from "./sqlite-repository.js";

const repository = createSqliteRepository(process.env.DATA_PATH ?? "./data/crm.sqlite");
const handler = createLeadHandler({
  repository,
  config: {
    apiToken: process.env.CRM_API_TOKEN ?? "local-development-token",
    encryptionSecret: process.env.CRM_ENCRYPTION_SECRET ?? "local-encryption-secret-change-me",
    hmacSecret: process.env.CRM_HMAC_SECRET ?? "local-hmac-secret-change-me",
    allowedSpikes: process.env.CRM_ALLOWED_SPIKES ?? "ritmo"
  }
});

export function createCrmServer() {
  return createServer(async (request, response) => {
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of request) {
        size += chunk.length;
        if (size > 16_384) break;
        chunks.push(chunk);
      }
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const webRequest = new Request(`http://${request.headers.host ?? "localhost"}${request.url}`, {
        method: request.method,
        headers: request.headers,
        body: request.method === "GET" || request.method === "HEAD" ? undefined : body
      });
      const webResponse = await handler(webRequest);
      response.writeHead(webResponse.status, Object.fromEntries(webResponse.headers));
      response.end(Buffer.from(await webResponse.arrayBuffer()));
    } catch {
      response.writeHead(500, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      response.end(JSON.stringify({ error: "internal_error" }));
    }
  });
}

if (process.env.NODE_ENV !== "test") {
  const port = Number(process.env.PORT ?? 3001);
  createCrmServer().listen(port, "0.0.0.0", () => {
    console.log(JSON.stringify({ service: "carpinteiro-crm", port, status: "listening" }));
  });
}
