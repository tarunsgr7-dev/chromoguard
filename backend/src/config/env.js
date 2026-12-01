import dotenv from 'dotenv';

dotenv.config();

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parsePositiveInt(process.env.PORT, 5000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || '',
  dbSsl: process.env.DB_SSL === 'true',
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  supabaseStorageBucket: process.env.SUPABASE_STORAGE_BUCKET || 'examination-images',
  maxUploadBytes: parsePositiveInt(process.env.MAX_UPLOAD_MB, 10) * 1024 * 1024,
  localAuthSecret: process.env.LOCAL_AUTH_SECRET || 'chromaguard-local-dev-secret',
  localTesterId: process.env.LOCAL_TESTER_ID || 'tester1',
  localTesterPassword: process.env.LOCAL_TESTER_PASSWORD || 'chromoguard123',
  localTesterUserId: process.env.SEED_USER_ID || '00000000-0000-0000-0000-000000000001',
};

/**
 * Validates that required environment variables are present before starting the server.
 */
export function validateEnv() {
  const missing = [];
  if (!env.databaseUrl) missing.push('DATABASE_URL');
  return missing;
}
