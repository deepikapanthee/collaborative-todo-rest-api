/**
 * Server entry point.
 *
 * Loads environment configuration, connects to MongoDB and starts the
 * Express HTTP listener. Shutdown is graceful: SIGINT/SIGTERM close the
 * database connection before the process exits.
 */
require('dotenv').config();

const createApp = require('./app');
const { connectDB, disconnectDB } = require('./config/db');

const PORT = Number(process.env.PORT) || 3000;

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.error(`[startup] Could not connect to MongoDB: ${err.message}`);
    process.exit(1);
  }

  const app = createApp();

  const server = app.listen(PORT, () => {
    console.log(`[server] To-Do REST API listening on http://localhost:${PORT}`);
    console.log(`[server] Try: curl http://localhost:${PORT}/api/tasks`);
  });

  // ---- Graceful shutdown -------------------------------------------------
  const shutdown = async (signal) => {
    console.log(`\n[server] Received ${signal}, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    // Force exit if the graceful window elapses.
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // Catch unexpected crashes without dumping raw stacks to clients.
  process.on('unhandledRejection', (reason) => {
    console.error('[server] Unhandled promise rejection:', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('[server] Uncaught exception:', err);
    shutdown('uncaughtException');
  });
}

start();
