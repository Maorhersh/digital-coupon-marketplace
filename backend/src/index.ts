/** Process entry point: start the HTTP server. */
import { createApp } from './app';
import { config } from './config';
import { pool } from './db/pool';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`Coupon marketplace API listening on port ${config.port}`);
});

// Graceful shutdown — drain the server then close the DB pool.
async function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
