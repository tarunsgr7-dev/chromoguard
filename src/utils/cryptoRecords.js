export const RECORDS_STORAGE_KEY = 'chromaguard_demo_records_v1';

export const PROTOTYPE_DISCLAIMER =
  'SIMULATED OUTPUT — NOT A MEDICALLY VALIDATED DRUG TEST RESULT.';

/**
 * Masks a SHA-256 hex digest so the full fingerprint is never exposed in the UI.
 */
export function maskSha256(hash) {
  const clean = typeof hash === 'string' ? hash.trim() : '';
  if (!clean) return 'Unavailable';
  if (clean.includes('••••')) return clean;
  if (clean.length <= 8) return `${clean.slice(0, 2)}••••`;
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

/**
 * Checks whether the browser supports Web Crypto API SHA-256 hashing.
 */
export function isWebCryptoSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof window.crypto !== 'undefined' &&
    typeof window.crypto.subtle !== 'undefined' &&
    typeof window.crypto.subtle.digest === 'function' &&
    typeof TextEncoder !== 'undefined'
  );
}

/**
 * Builds a deterministic JSON representation of a demonstration record.
 */
export function buildDeterministicPayload(record) {
  const canonical = {
    createdAt: String(record?.createdAt || ''),
    isDemonstrationRecord: true,
    recordId: String(record?.recordId || ''),
    sampleId: String(record?.sampleId || ''),
    workflowStatus: String(record?.workflowStatus || ''),
  };
  return JSON.stringify(canonical);
}

/**
 * Computes a SHA-256 hex digest using crypto.subtle.digest.
 */
export async function computeRecordSha256(record) {
  if (!isWebCryptoSupported()) {
    return {
      supported: false,
      hash: null,
      error:
        'Browser Web Crypto API (crypto.subtle.digest) is unavailable in this environment.',
    };
  }

  try {
    const payload = buildDeterministicPayload(record);
    const bytes = new TextEncoder().encode(payload);
    const digestBuffer = await window.crypto.subtle.digest('SHA-256', bytes);
    const hashArray = Array.from(new Uint8Array(digestBuffer));
    const hex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    return { supported: true, hash: hex };
  } catch (err) {
    return {
      supported: false,
      hash: null,
      error: err?.message || 'Unable to compute SHA-256 digest.',
    };
  }
}

export function loadDemoRecords() {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveDemoRecords(records) {
  try {
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
    return true;
  } catch {
    try {
      const compact = records.map(({ imagePreviewUrl, ...rest }) => rest);
      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

export async function createSeedDemoRecords() {
  const seeds = [
    {
      recordId: 'DEMO-REC-1001',
      sampleId: 'DEMO-SAMPLE-01',
      createdAt: '2026-12-01T09:15:00.000Z',
      workflowStatus: 'Demonstration Workflow Completed',
      verificationStatus: 'Pending Verification',
      isDemonstrationRecord: true,
      imagePreviewUrl: null,
    },
    {
      recordId: 'DEMO-REC-1002',
      sampleId: 'DEMO-SAMPLE-02',
      createdAt: '2026-12-01T10:30:00.000Z',
      workflowStatus: 'Demonstration Workflow Completed',
      verificationStatus: 'Pending Verification',
      isDemonstrationRecord: true,
      imagePreviewUrl: null,
    },
  ];

  return Promise.all(
    seeds.map(async (item) => {
      const res = await computeRecordSha256(item);
      return {
        ...item,
        originalHash: res.hash,
        cryptoSupported: res.supported,
      };
    })
  );
}
