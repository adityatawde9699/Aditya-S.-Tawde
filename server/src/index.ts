import { serve } from '@hono/node-server';

import app from './app.js';
import { config } from './config.js';

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`Portfolio backend listening on http://localhost:${info.port}`);
});

// Graceful shutdown: Render sends SIGTERM on deploy/restart. Stop accepting
// connections and let in-flight requests (and their email sends) finish.
function shutdown(signal: string) {
  console.log(`${signal} received, shutting down…`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
