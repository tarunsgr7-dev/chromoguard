import multer from 'multer';
import { env } from '../config/env.js';

/**
 * 404 handler for unmatched routes.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found.`,
    },
  });
}

/**
 * Centralized Express error handler.
 */
export function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `Uploaded image exceeds the ${Math.round(env.maxUploadBytes / (1024 * 1024))}MB limit.`
        : err.message;
    return res.status(400).json({
      error: {
        code: err.code || 'UPLOAD_ERROR',
        message,
      },
    });
  }

  const statusCode = err?.statusCode || 500;
  const code = err?.code || 'INTERNAL_ERROR';
  const message =
    err?.isOperational || env.nodeEnv !== 'production'
      ? err?.message || 'An unexpected error occurred.'
      : 'Internal server error.';

  if (statusCode >= 500) {
    console.error('[Error]', err);
  }

  return res.status(statusCode).json({
    error: {
      code,
      message,
      ...(err?.details ? { details: err.details } : {}),
    },
  });
}
