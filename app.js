/**
 * Express application factory.
 *
 * Wires the middleware layers (JSON body parsing, CORS, routing, 404
 * fallback and the global error catcher) and exports the app without
 * starting a listener — the HTTP server itself lives in server.js, which
 * keeps the app testable.
 */
const express = require('express');
const cors = require('cors');

const taskRoutes = require('./routes/task.routes');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  // ---- Middleware layers -------------------------------------------------
  // Parse and safely guard incoming JSON request bodies.
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true }));

  const corsOrigin = process.env.CORS_ORIGIN || '*';
  app.use(cors({ origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((s) => s.trim()) }));

  // Lightweight request logger for observability in development.
  if (process.env.NODE_ENV !== 'test') {
    app.use((req, _res, next) => {
      console.log(`[http] ${req.method} ${req.originalUrl}`);
      next();
    });
  }

  // ---- Routes -----------------------------------------------------------
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
  });

  // All five functional endpoints live under /api/tasks.
  app.use('/api/tasks', taskRoutes);

  // ---- Fallbacks & error handling --------------------------------------
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
