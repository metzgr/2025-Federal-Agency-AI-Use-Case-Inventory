import { serve } from "@hono/node-server";

import { createApiApp } from "./app";
import { loadInventoryRepository } from "./load-repository";

function portFromEnvironment(): number {
  const raw = process.env.PORT ?? "8080";
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`PORT must be an integer from 1 through 65535; received ${raw}.`);
  }
  return port;
}

async function main(): Promise<void> {
  const repository = await loadInventoryRepository();
  const app = createApiApp({
    repository,
    publicOrigin: process.env.PUBLIC_ORIGIN,
  });
  const port = portFromEnvironment();
  const server = serve({ fetch: app.fetch, port }, (info) => {
    console.log(
      `Federal AI Use Case Inventory listening on http://localhost:${info.port}`,
    );
  });

  let closing = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (closing) return;
    closing = true;
    console.log(`Received ${signal}; closing the HTTP server.`);
    server.close((error) => {
      if (error) {
        console.error("The HTTP server did not close cleanly.", error);
        process.exitCode = 1;
      }
    });
  };

  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

main().catch((error) => {
  console.error("Federal AI Use Case Inventory failed to start.", error);
  process.exitCode = 1;
});
