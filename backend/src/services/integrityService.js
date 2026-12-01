import { query, withDbFallback } from '../config/db.js';
import {
  localFindExamination,
  localSaveVerification,
  localTamperExamination,
} from '../db/localStore.js';
import {
  buildDeterministicPayload,
  computeRecordSha256,
  maskSha256,
} from '../utils/canonicalHash.js';
import { AppError } from '../utils/AppError.js';

const tamperedOriginalSampleIds = new Map();

/**
 * Simulates (or resets) a 1-byte tamper on sample_id so backend SHA-256 verification
 * genuinely detects a hash mismatch.
 */
export async function simulateRecordTamper({ recordId, userId, action = 'tamper' }) {
  return withDbFallback(
    async () => {
      const { rows } = await query(
        `SELECT id, record_id, sample_id
         FROM examinations
         WHERE record_id = $1 AND user_id = $2`,
        [recordId, userId]
      );
      const exam = rows[0];
      if (!exam) {
        throw new AppError('Examination record not found.', 404, 'RECORD_NOT_FOUND');
      }

      if (action === 'reset') {
        const restored = tamperedOriginalSampleIds.get(exam.record_id) || exam.sample_id;
        tamperedOriginalSampleIds.delete(exam.record_id);
        await query(
          `UPDATE examinations
           SET sample_id = $1, verification_status = 'Pending Verification', updated_at = NOW()
           WHERE id = $2`,
          [restored, exam.id]
        );
        return {
          recordId: exam.record_id,
          sampleId: restored,
          tampered: false,
          verificationStatus: 'Pending Verification',
        };
      }

      if (!tamperedOriginalSampleIds.has(exam.record_id)) {
        tamperedOriginalSampleIds.set(exam.record_id, exam.sample_id);
      }
      const base = tamperedOriginalSampleIds.get(exam.record_id);
      const flippedChar = base.slice(-1) === 'X' ? 'Y' : 'X';
      const mutated = `${base.slice(0, -1)}${flippedChar}`;

      await query(
        `UPDATE examinations
         SET sample_id = $1, updated_at = NOW()
         WHERE id = $2`,
        [mutated, exam.id]
      );

      return {
        recordId: exam.record_id,
        sampleId: mutated,
        tampered: true,
        verificationStatus: 'Tamper Simulated',
      };
    },
    () => {
      const result = localTamperExamination({ recordId, userId, action });
      if (!result) {
        throw new AppError('Examination record not found.', 404, 'RECORD_NOT_FOUND');
      }
      return {
        recordId: result.exam.record_id,
        sampleId: result.exam.sample_id,
        tampered: result.tampered,
        verificationStatus: result.exam.verification_status,
      };
    }
  );
}

/**
 * Recalculates the SHA-256 digest for an examination record, compares it against original_hash,
 * logs the verification event in integrity_verifications (or local store), and updates verification_status.
 */
export async function verifyExaminationIntegrity({ recordId, userId }) {
  return withDbFallback(
    async () => {
      const { rows } = await query(
        `SELECT id, record_id, user_id, sample_id, workflow_status,
                verification_status, is_demonstration_record, original_hash, created_at
         FROM examinations
         WHERE record_id = $1 AND user_id = $2`,
        [recordId, userId]
      );

      const exam = rows[0];
      if (!exam) {
        throw new AppError('Examination record not found.', 404, 'RECORD_NOT_FOUND');
      }

      const recordSnapshot = {
        createdAt: new Date(exam.created_at).toISOString(),
        isDemonstrationRecord: exam.is_demonstration_record,
        recordId: exam.record_id,
        sampleId: exam.sample_id,
        workflowStatus: exam.workflow_status,
      };

      const canonicalPayload = buildDeterministicPayload(recordSnapshot);
      const recalculatedHash = computeRecordSha256(recordSnapshot);
      const expectedHash = (exam.original_hash || '').trim();
      const isMatch = Boolean(expectedHash) && recalculatedHash === expectedHash;
      const status = isMatch ? 'Verified (Match)' : 'Mismatch Detected';

      await query(
        `INSERT INTO integrity_verifications
           (examination_id, verified_by, expected_hash, recalculated_hash, is_match, status)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [exam.id, userId, expectedHash, recalculatedHash, isMatch, status]
      );

      await query(
        `UPDATE examinations
         SET verification_status = $1, updated_at = NOW()
         WHERE id = $2`,
        [status, exam.id]
      );

      const maskedExpected = maskSha256(expectedHash);
      const maskedRecalculated = maskSha256(recalculatedHash);

      return {
        recordId: exam.record_id,
        sampleId: exam.sample_id,
        expectedHash: maskedExpected,
        recalculatedHash: maskedRecalculated,
        integritySeal: maskedExpected ? `Server-Sealed Integrity • ${maskedExpected}` : null,
        isMatch,
        verificationStatus: status,
        canonicalPayload,
        verifiedAt: new Date().toISOString(),
      };
    },
    () => {
      const exam = localFindExamination({ recordId, userId });
      if (!exam) {
        throw new AppError('Examination record not found.', 404, 'RECORD_NOT_FOUND');
      }

      const recordSnapshot = {
        createdAt: new Date(exam.created_at).toISOString(),
        isDemonstrationRecord: exam.is_demonstration_record,
        recordId: exam.record_id,
        sampleId: exam.sample_id,
        workflowStatus: exam.workflow_status,
      };

      const canonicalPayload = buildDeterministicPayload(recordSnapshot);
      const recalculatedHash = computeRecordSha256(recordSnapshot);
      const expectedHash = (exam.original_hash || '').trim();
      const isMatch = Boolean(expectedHash) && recalculatedHash === expectedHash;
      const status = isMatch ? 'Verified (Match)' : 'Mismatch Detected';

      localSaveVerification({
        examId: exam.id,
        userId,
        expectedHash,
        recalculatedHash,
        isMatch,
        status,
      });

      const maskedExpected = maskSha256(expectedHash);
      const maskedRecalculated = maskSha256(recalculatedHash);

      return {
        recordId: exam.record_id,
        sampleId: exam.sample_id,
        expectedHash: maskedExpected,
        recalculatedHash: maskedRecalculated,
        integritySeal: maskedExpected ? `Server-Sealed Integrity • ${maskedExpected}` : null,
        isMatch,
        verificationStatus: status,
        canonicalPayload,
        verifiedAt: new Date().toISOString(),
      };
    }
  );
}
