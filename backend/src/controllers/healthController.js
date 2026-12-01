import { checkDatabaseConnection, shouldUseLocalStore } from '../config/db.js';

/**
 * GET /api/v1/health
 * Reports API and storage readiness.
 */
export async function getHealth(_req, res) {
  if (shouldUseLocalStore()) {
    return res.status(200).json({
      status: 'ok',
      service: 'chromaguard-backend',
      database: 'local-memory',
      timestamp: new Date().toISOString(),
    });
  }

  let dbConnected = false;
  try {
    dbConnected = await checkDatabaseConnection();
  } catch {
    dbConnected = false;
  }

  const statusCode = dbConnected ? 200 : 503;
  res.status(statusCode).json({
    status: dbConnected ? 'ok' : 'degraded',
    service: 'chromaguard-backend',
    database: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
}
