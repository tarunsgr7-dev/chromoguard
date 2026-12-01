import crypto from 'node:crypto';
import { query, withDbFallback } from '../config/db.js';
import {
  localCreateExamination,
  localGetExaminationDetails,
  localListExaminations,
} from '../db/localStore.js';
import { computeRecordSha256 } from '../utils/canonicalHash.js';
import { AppError } from '../utils/AppError.js';
import { getSignedImageUrl, uploadExaminationImage } from './storageService.js';

function mapExaminationRow(row, signedImageUrl = null) {
  return {
    id: row.id,
    recordId: row.record_id,
    sampleId: row.sample_id,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    workflowStatus: row.workflow_status,
    verificationStatus: row.verification_status,
    isDemonstrationRecord: row.is_demonstration_record,
    imageUrl: signedImageUrl || row.image_url || null,
    imageSha256: row.image_sha256 || null,
    originalHash: row.original_hash,
  };
}

function generateRecordId() {
  const randomSuffix = crypto.randomInt(100000, 999999);
  return `DEMO-REC-${randomSuffix}`;
}

/**
 * Creates a new examination record, uploads the image (if provided), and stores its canonical SHA-256 hash.
 */
export async function createExamination({ userId, sampleId, file }) {
  const recordId = generateRecordId();
  const createdAt = new Date().toISOString();
  const workflowStatus = 'Image Received';
  const verificationStatus = 'Pending Verification';

  let imagePath = null;
  let imageUrl = null;
  let imageSha256 = null;

  if (file) {
    const uploaded = await uploadExaminationImage({ userId, recordId, file });
    imagePath = uploaded.imagePath;
    imageUrl = uploaded.imageUrl;
    imageSha256 = uploaded.imageSha256;
  }

  const originalHash = computeRecordSha256({
    createdAt,
    isDemonstrationRecord: true,
    recordId,
    sampleId,
    workflowStatus,
  });

  const row = await withDbFallback(
    async () => {
      const { rows } = await query(
        `INSERT INTO examinations (
           record_id, user_id, sample_id, workflow_status, verification_status,
           is_demonstration_record, image_path, image_url, image_sha256, original_hash, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING *`,
        [
          recordId,
          userId,
          sampleId,
          workflowStatus,
          verificationStatus,
          true,
          imagePath,
          imageUrl,
          imageSha256,
          originalHash,
          createdAt,
        ]
      );
      return rows[0];
    },
    () =>
      localCreateExamination({
        recordId,
        userId,
        sampleId,
        workflowStatus,
        verificationStatus,
        isDemonstrationRecord: true,
        imagePath,
        imageUrl,
        imageSha256,
        originalHash,
        createdAt,
      })
  );

  return mapExaminationRow(row, imageUrl);
}

/**
 * Lists all examination records belonging to the authenticated user.
 */
export async function listExaminations({ userId, limit = 50, offset = 0 }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const rows = await withDbFallback(
    async () => {
      const result = await query(
        `SELECT *
         FROM examinations
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, safeLimit, safeOffset]
      );
      return result.rows;
    },
    () => localListExaminations({ userId, limit: safeLimit, offset: safeOffset })
  );

  return rows.map((row) => mapExaminationRow(row));
}

/**
 * Fetches a single examination record along with its latest analysis and verification history.
 */
export async function getExaminationByRecordId({ recordId, userId }) {
  const details = await withDbFallback(
    async () => {
      const { rows } = await query(
        `SELECT *
         FROM examinations
         WHERE record_id = $1 AND user_id = $2`,
        [recordId, userId]
      );

      const exam = rows[0];
      if (!exam) {
        throw new AppError('Examination record not found.', 404, 'RECORD_NOT_FOUND');
      }

      const [{ rows: analysisRows }, { rows: verificationRows }] = await Promise.all([
        query(
          `SELECT id, steps, summary, completed_at, created_at
           FROM analysis_results
           WHERE examination_id = $1
           ORDER BY created_at DESC
           LIMIT 1`,
          [exam.id]
        ),
        query(
          `SELECT id, expected_hash, recalculated_hash, is_match, status, verified_at
           FROM integrity_verifications
           WHERE examination_id = $1
           ORDER BY verified_at DESC
           LIMIT 10`,
          [exam.id]
        ),
      ]);

      return {
        exam,
        latestAnalysis: analysisRows[0] || null,
        verificationHistory: verificationRows,
      };
    },
    () => {
      const localDetails = localGetExaminationDetails({ recordId, userId });
      if (!localDetails) {
        throw new AppError('Examination record not found.', 404, 'RECORD_NOT_FOUND');
      }
      return localDetails;
    }
  );

  const signedUrl = await getSignedImageUrl(details.exam.image_path);

  return {
    ...mapExaminationRow(details.exam, signedUrl),
    latestAnalysis: details.latestAnalysis,
    verificationHistory: details.verificationHistory,
  };
}
