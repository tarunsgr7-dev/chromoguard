import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { signLocalToken } from '../utils/localToken.js';

/**
 * POST /api/v1/auth/login
 * Authenticates local development tester credentials without requiring Supabase Auth.
 */
export function loginLocalUser(req, res, next) {
  try {
    const identifier = String(
      req.body?.testerId || req.body?.email || req.body?.username || ''
    ).trim();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      throw new AppError('Tester ID and password are required.', 400, 'VALIDATION_ERROR');
    }

    if (identifier !== env.localTesterId || password !== env.localTesterPassword) {
      throw new AppError('Incorrect Tester ID or Password.', 401, 'INVALID_CREDENTIALS');
    }

    const user = {
      id: env.localTesterUserId,
      email: `${env.localTesterId}@chromaguard.local`,
      role: 'authenticated',
      userMetadata: {
        testerId: env.localTesterId,
        mode: 'local-dev',
      },
    };

    const accessToken = signLocalToken(user);

    res.json({
      accessToken,
      user,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/auth/me
 * Returns the authenticated user attached by requireAuth.
 */
export function getCurrentUser(req, res) {
  res.json({
    user: req.user,
  });
}
