import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { computeRecordSha256 } from '../utils/canonicalHash.js';

const examinations = [];
const analysisResults = new Map(); // examination_id -> array of analysis rows
const integrityVerifications = new Map(); // examination_id -> array of verification rows

function initSeedRecords() {
  if (examinations.length > 0) return;

  const seeds = [
    {
      recordId: 'DEMO-REC-1001',
      sampleId: 'DEMO-SAMPLE-01',
      createdAt: '2026-12-01T09:15:00.000Z',
      workflowStatus: 'Demonstration Workflow Completed',
      verificationStatus: 'Pending Verification',
      isDemonstrationRecord: true,
    },
    {
      recordId: 'DEMO-REC-1002',
      sampleId: 'DEMO-SAMPLE-02',
      createdAt: '2026-12-01T10:30:00.000Z',
      workflowStatus: 'Demonstration Workflow Completed',
      verificationStatus: 'Pending Verification',
      isDemonstrationRecord: true,
    },
  ];

  for (const item of seeds) {
    const originalHash = computeRecordSha256(item);
    examinations.push({
      id: crypto.randomUUID(),
      record_id: item.recordId,
      user_id: env.localTesterUserId,
      sample_id: item.sampleId,
      workflow_status: item.workflowStatus,
      verification_status: item.verificationStatus,
      is_demonstration_record: item.isDemonstrationRecord,
      image_path: null,
      image_url: null,
      image_sha256: null,
      original_hash: originalHash,
      created_at: item.createdAt,
      updated_at: item.createdAt,
    });
  }
}

initSeedRecords();

export function localCreateExamination({
  recordId,
  userId,
  sampleId,
  workflowStatus,
  verificationStatus,
  isDemonstrationRecord,
  imagePath,
  imageUrl,
  imageSha256,
  originalHash,
  createdAt,
}) {
  const row = {
    id: crypto.randomUUID(),
    record_id: recordId,
    user_id: userId,
    sample_id: sampleId,
    workflow_status: workflowStatus,
    verification_status: verificationStatus,
    is_demonstration_record: isDemonstrationRecord,
    image_path: imagePath,
    image_url: imageUrl,
    image_sha256: imageSha256,
    original_hash: originalHash,
    created_at: createdAt,
    updated_at: createdAt,
  };
  examinations.unshift(row);
  return row;
}

export function localListExaminations({ userId, limit = 50, offset = 0 }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  return examinations
    .filter((row) => row.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(safeOffset, safeOffset + safeLimit);
}

export function localFindExamination({ recordId, userId }) {
  return examinations.find((row) => row.record_id === recordId && row.user_id === userId) || null;
}

export function localGetExaminationDetails({ recordId, userId }) {
  const exam = localFindExamination({ recordId, userId });
  if (!exam) return null;

  const analyses = analysisResults.get(exam.id) || [];
  const verifications = integrityVerifications.get(exam.id) || [];

  return {
    exam,
    latestAnalysis: analyses[0] || null,
    verificationHistory: verifications.slice(0, 10),
  };
}

export function localSaveAnalysisResult({
  examId,
  steps,
  summary,
  nextWorkflowStatus,
  updatedHash,
}) {
  const exam = examinations.find((row) => row.id === examId);
  if (!exam) return null;

  const now = new Date().toISOString();
  const analysis = {
    id: crypto.randomUUID(),
    steps,
    summary,
    completed_at: now,
    created_at: now,
  };

  const existing = analysisResults.get(exam.id) || [];
  existing.unshift(analysis);
  analysisResults.set(exam.id, existing);

  exam.workflow_status = nextWorkflowStatus;
  exam.original_hash = updatedHash;
  exam.updated_at = now;

  return analysis;
}

export function localSaveVerification({
  examId,
  userId,
  expectedHash,
  recalculatedHash,
  isMatch,
  status,
}) {
  const exam = examinations.find((row) => row.id === examId);
  if (!exam) return null;

  const now = new Date().toISOString();
  const verificationRow = {
    id: crypto.randomUUID(),
    expected_hash: expectedHash,
    recalculated_hash: recalculatedHash,
    is_match: isMatch,
    status,
    verified_at: now,
  };

  const existing = integrityVerifications.get(exam.id) || [];
  existing.unshift(verificationRow);
  integrityVerifications.set(exam.id, existing);

  exam.verification_status = status;
  exam.updated_at = now;

  return verificationRow;
}

export function localTamperExamination({ recordId, userId, action }) {
  const exam = localFindExamination({ recordId, userId });
  if (!exam) return null;

  const now = new Date().toISOString();

  if (action === 'reset') {
    if (exam._original_sample_id) {
      exam.sample_id = exam._original_sample_id;
      delete exam._original_sample_id;
    }
    exam.verification_status = 'Pending Verification';
    exam.updated_at = now;
    return { exam, tampered: false };
  }

  if (!exam._original_sample_id) {
    exam._original_sample_id = exam.sample_id;
  }

  const base = exam._original_sample_id;
  const lastChar = base.slice(-1);
  const flippedChar = lastChar === 'X' ? 'Y' : 'X';
  exam.sample_id = `${base.slice(0, -1)}${flippedChar}`;
  exam.updated_at = now;

  return { exam, tampered: true };
}
