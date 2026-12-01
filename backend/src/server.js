import { createApp } from './app.js';
import { env, validateEnv } from './config/env.js';
import { closePool } from './config/db.js';

const missingEnv = validateEnv();
if (missingEnv.length > 0) {
  console.warn(
    `[Startup Warning] Missing environment variables: ${missingEnv.join(', ')}. ` +
      'Copy .env.example to .env and configure them before handling live requests.'
  );
}

const app = createApp();
const server = app.listen(env.port, () => {
  console.log(`ChromaGuard backend listening on http://localhost:${env.port}`);
});

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
