import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { verifyLocalToken } from '../utils/localToken.js';

/**
 * Verifies the Bearer JWT (local dev token first, then Supabase Auth if configured)
 * and attaches the authenticated user to req.user.
 */
export async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError('Missing or invalid Authorization header.', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError('Authentication token is required.', 401, 'UNAUTHORIZED');
    }

    const localUser = verifyLocalToken(token);
    if (localUser) {
      req.user = localUser;
      req.accessToken = token;
      return next();
    }

    if (!isSupabaseConfigured()) {
      throw new AppError('Invalid or expired authentication token.', 401, 'UNAUTHORIZED');
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      throw new AppError('Invalid or expired authentication token.', 401, 'UNAUTHORIZED');
    }

    req.user = {
      id: data.user.id,
      email: data.user.email || null,
      role: data.user.role || 'authenticated',
      userMetadata: data.user.user_metadata || {},
    };
    req.accessToken = token;

    next();
  } catch (err) {
    next(err instanceof AppError ? err : new AppError('Authentication failed.', 401, 'UNAUTHORIZED'));
  }
}
