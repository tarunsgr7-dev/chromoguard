import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase.js';
import { env } from '../config/env.js';
import { computeBufferSha256 } from '../utils/canonicalHash.js';
import { AppError } from '../utils/AppError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

export function resolveLocalImagePath(storagePath) {
  if (!storagePath) return null;
  return path.join(LOCAL_UPLOADS_DIR, storagePath);
}

function buildLocalImageUrl(storagePath) {
  return `http://localhost:${env.port}/uploads/${storagePath.replace(/\\/g, '/')}`;
}

/**
 * Uploads an examination image to Supabase Storage (if configured) or local disk
 * and returns its path, accessible URL, and SHA-256 digest.
 */
export async function uploadExaminationImage({ userId, recordId, file }) {
  if (!file || !file.buffer) {
    throw new AppError('Image file is required.', 400, 'MISSING_FILE');
  }

  const imageSha256 = computeBufferSha256(file.buffer);
  const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
  const storagePath = `${userId}/${recordId}${ext}`;

  if (!isSupabaseConfigured()) {
    const targetPath = path.join(LOCAL_UPLOADS_DIR, storagePath);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, file.buffer);

    return {
      imagePath: storagePath,
      imageUrl: buildLocalImageUrl(storagePath),
      imageSha256,
    };
  }

  const supabase = getSupabaseClient();
  const { error: uploadError } = await supabase.storage
    .from(env.supabaseStorageBucket)
    .upload(storagePath, file.buffer, {
      contentType: file.mimetype || 'image/png',
      upsert: true,
    });

  if (uploadError) {
    throw new AppError(
      `Failed to store examination image: ${uploadError.message}`,
      502,
      'STORAGE_UPLOAD_FAILED'
    );
  }

  const { data: signedData, error: signedError } = await supabase.storage
    .from(env.supabaseStorageBucket)
    .createSignedUrl(storagePath, 60 * 60);

  return {
    imagePath: storagePath,
    imageUrl: signedError ? null : signedData?.signedUrl || null,
    imageSha256,
  };
}

/**
 * Generates a short-lived signed URL (or local uploads URL) for an existing stored image path.
 */
export async function getSignedImageUrl(imagePath, expiresInSeconds = 3600) {
  if (!imagePath) return null;

  if (!isSupabaseConfigured()) {
    return buildLocalImageUrl(imagePath);
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(env.supabaseStorageBucket)
    .createSignedUrl(imagePath, expiresInSeconds);
  return error ? null : data?.signedUrl || null;
}
