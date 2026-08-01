import { createServer } from "node:http";

export function createCrmServer() {
  return createServer((request, response) => {
    response.setHeader("content-type", "application/json; charset=utf-8");

    if (request.method === "GET" && request.url === "/health") {
      response.writeHead(200);
      response.end(JSON.stringify({ service: "carpinteiro-crm", status: "ok" }));
      return;
    }

    if (request.method === "GET" && request.url === "/v1") {
      response.writeHead(200);
      response.end(JSON.stringify({
        service: "carpinteiro-crm",
        version: 1,
        status: "scaffold",
        plannedResources: ["leads", "consents", "data-subject-requests"]
      }));
      return;
    }

    response.writeHead(404);
    response.end(JSON.stringify({ error: "not_found" }));
  });
}

if (process.env.NODE_ENV !== "test") {
  const port = Number(process.env.PORT ?? 3001);
  createCrmServer().listen(port, "0.0.0.0", () => {
    console.log(JSON.stringify({ service: "carpinteiro-crm", port, status: "listening" }));
  });
}
