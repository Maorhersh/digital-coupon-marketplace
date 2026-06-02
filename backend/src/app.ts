/** Express app assembly: middleware, route mounting, error handling. */
import express from 'express';
import resellerRoutes from './routes/resellerRoutes';
import customerRoutes from './routes/customerRoutes';
import adminRoutes from './routes/adminRoutes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();

  app.use(express.json());

  // Liveness probe.
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  // Mount the more specific prefixes FIRST so they match before the reseller
  // router (which lives at the bare /api/v1 prefix and applies reseller auth).
  // Admin CRUD API (bearer-protected).
  app.use('/api/v1/admin', adminRoutes);
  // Direct-customer (frontend) API (public).
  app.use('/api/v1/customer', customerRoutes);
  // Reseller external REST API (bearer-protected) — matched last.
  app.use('/api/v1', resellerRoutes);

  // Unknown route + central error handler (must be registered last).
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
