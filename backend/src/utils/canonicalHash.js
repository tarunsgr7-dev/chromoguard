import crypto from 'node:crypto';

/**
 * Builds the canonical JSON payload matching the frontend's deterministic structure.
 */
export function buildDeterministicPayload(record) {
  const canonical = {
    createdAt: String(record?.createdAt || ''),
    isDemonstrationRecord: Boolean(record?.isDemonstrationRecord ?? true),
    recordId: String(record?.recordId || ''),
    sampleId: String(record?.sampleId || ''),
    workflowStatus: String(record?.workflowStatus || ''),
  };
  return JSON.stringify(canonical);
}

/**
 * Computes a lowercase hex SHA-256 digest of the canonical record payload.
 */
export function computeRecordSha256(record) {
  const payload = buildDeterministicPayload(record);
  return crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
}

/**
 * Computes a lowercase hex SHA-256 digest of a binary Buffer (e.g., uploaded image).
 */
export function computeBufferSha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * Masks a SHA-256 hex digest so the full hash remains secret on the backend.
 */
export function maskSha256(hash) {
  const clean = typeof hash === 'string' ? hash.trim() : '';
  if (!clean) return null;
  if (clean.length <= 8) return `${clean.slice(0, 2)}••••`;
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}
