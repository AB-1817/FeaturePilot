import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  await connectDatabase(env.MONGODB_URI);
  console.log('[FeaturePilot] Connected to MongoDB');

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[FeaturePilot] API server running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[FeaturePilot] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[FeaturePilot] Failed to start server:', err.message);
  process.exit(1);
});
