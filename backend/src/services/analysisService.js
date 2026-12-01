import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { env } from '../config/env.js';
import { query, withDbFallback } from '../config/db.js';
import { localFindExamination, localSaveAnalysisResult } from '../db/localStore.js';
import { computeRecordSha256 } from '../utils/canonicalHash.js';
import { AppError } from '../utils/AppError.js';
import { getSignedImageUrl, resolveLocalImagePath } from './storageService.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LAB_SCRIPT_PATH = path.resolve(__dirname, '../../scripts/lab_analysis.py');

const DEFAULT_WORKFLOW_STEPS = [
  { step: 'Quality Check (Variance of Laplacian Blur & Brightness)', status: 'completed' },
  { step: 'Reference Card Detection & Lighting Calibration', status: 'completed' },
  { step: 'BGR -> CIELAB (L*a*b*) Color Space Transform', status: 'completed' },
  { step: 'Strip ROI & ΔE Color Distance Classification', status: 'completed' },
  { step: 'Private Server-Sealed SHA-256 Signing', status: 'completed' },
];

function buildFallbackLabMetrics(reason) {
  return {
    colorSpace: 'CIELAB',
    fallback: true,
    fallbackReason: reason,
    imageDimensions: null,
    quality: {
      laplacianVariance: 0,
      brightness: 128,
      passed: false,
      reason,
    },
    calibration: {
      mode: 'Cassette White-Point Fallback',
      cardDetected: false,
      cardBoundingBox: null,
      lightingBias: { deltaL: 0, deltaA: 0, deltaB: 0 },
      swatches: [],
    },
    classification: 'INVALID / RECAPTURE',
    controlLine: { deltaE: 0, detected: false },
    panels: [
      { panel: 'THC', L: 50, a: 0, b: 0, deltaE: 0, status: 'INVALID / RECAPTURE' },
      { panel: 'COC', L: 50, a: 0, b: 0, deltaE: 0, status: 'INVALID / RECAPTURE' },
      { panel: 'AMP', L: 50, a: 0, b: 0, deltaE: 0, status: 'INVALID / RECAPTURE' },
      { panel: 'OPI', L: 50, a: 0, b: 0, deltaE: 0, status: 'INVALID / RECAPTURE' },
    ],
    channels: {
      L: { mean: 50.0, std: 0.0, min: 50.0, max: 50.0 },
      a: { mean: 0.0, std: 0.0, min: 0.0, max: 0.0 },
      b: { mean: 0.0, std: 0.0, min: 0.0, max: 0.0 },
    },
    meanColor: { hex: '#808080', rgb: [128, 128, 128] },
    dominantColor: {
      hex: '#808080',
      rgb: [128, 128, 128],
      lab: { L: 50.0, a: 0.0, b: 0.0 },
      dominanceRatio: 1.0,
    },
  };
}

async function runPythonLabAnalysis({ imagePath, userId, recordId }) {
  if (!imagePath) {
    return {
      cielab: buildFallbackLabMetrics('No image attached to this demonstration record.'),
      annotatedImageUrl: null,
    };
  }

  let localPath = resolveLocalImagePath(imagePath);
  let tempFilePath = null;
  const annotatedRelPath = `${userId}/${recordId}-annotated.png`;
  const annotatedLocalPath = resolveLocalImagePath(annotatedRelPath);

  try {
    let fileExists = false;
    if (localPath) {
      try {
        await fs.access(localPath);
        fileExists = true;
      } catch {
        fileExists = false;
      }
    }

    if (!fileExists) {
      const signedUrl = await getSignedImageUrl(imagePath);
      if (!signedUrl) {
        return {
          cielab: buildFallbackLabMetrics('Image file unavailable for CIELAB processing.'),
          annotatedImageUrl: null,
        };
      }

      const response = await fetch(signedUrl);
      if (!response.ok) {
        return {
          cielab: buildFallbackLabMetrics(`Unable to fetch image (${response.status}).`),
          annotatedImageUrl: null,
        };
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      const ext = path.extname(imagePath) || '.png';
      tempFilePath = path.join(os.tmpdir(), `chromaguard-${Date.now()}${ext}`);
      await fs.writeFile(tempFilePath, buffer);
      localPath = tempFilePath;
    }

    await fs.mkdir(path.dirname(annotatedLocalPath), { recursive: true });

    const pythonBin = process.env.PYTHON_BIN || 'python';
    const { stdout } = await execFileAsync(
      pythonBin,
      [LAB_SCRIPT_PATH, localPath, '--annotated-out', annotatedLocalPath],
      {
        timeout: 20000,
        maxBuffer: 2 * 1024 * 1024,
      }
    );

    const parsed = JSON.parse(stdout.trim());

    let annotatedImageUrl = null;
    try {
      await fs.access(annotatedLocalPath);
      annotatedImageUrl = `http://localhost:${env.port}/uploads/${annotatedRelPath.replace(/\\/g, '/')}`;
    } catch {
      annotatedImageUrl = null;
    }

    return {
      cielab: {
        ...parsed,
        fallback: false,
      },
      annotatedImageUrl,
    };
  } catch (err) {
    console.warn(`[CIELAB Fallback] Python/OpenCV analysis failed: ${err?.message || err}`);
    return {
      cielab: buildFallbackLabMetrics(err?.message || 'Python/OpenCV execution failed.'),
      annotatedImageUrl: null,
    };
  } finally {
    if (tempFilePath) {
      await fs.unlink(tempFilePath).catch(() => {});
    }
  }
}

/**
 * Executes and persists the 5-stage OpenCV CIELAB analysis workflow for an examination record.
 */
export async function runExaminationAnalysis({ recordId, userId }) {
  const exam = await withDbFallback(
    async () => {
      const { rows } = await query(
        `SELECT id, record_id, sample_id, workflow_status, is_demonstration_record, image_path, created_at
         FROM examinations
         WHERE record_id = $1 AND user_id = $2`,
        [recordId, userId]
      );
      if (!rows[0]) {
        throw new AppError('Examination record not found.', 404, 'RECORD_NOT_FOUND');
      }
      return rows[0];
    },
    () => {
      const found = localFindExamination({ recordId, userId });
      if (!found) {
        throw new AppError('Examination record not found.', 404, 'RECORD_NOT_FOUND');
      }
      return found;
    }
  );

  const { cielab, annotatedImageUrl } = await runPythonLabAnalysis({
    imagePath: exam.image_path,
    userId,
    recordId: exam.record_id,
  });

  const nextWorkflowStatus = 'Demonstration Workflow Completed';
  const updatedHash = computeRecordSha256({
    createdAt: new Date(exam.created_at).toISOString(),
    isDemonstrationRecord: exam.is_demonstration_record,
    recordId: exam.record_id,
    sampleId: exam.sample_id,
    workflowStatus: nextWorkflowStatus,
  });

  const summary = {
    disclaimer: 'SIMULATED OUTPUT — NOT A MEDICALLY VALIDATED DRUG TEST RESULT.',
    completedSteps: DEFAULT_WORKFLOW_STEPS.length,
    mode: cielab.fallback ? 'prototype-demonstration-fallback' : 'opencv-cielab',
    annotatedImageUrl,
    cielab,
  };

  const analysis = await withDbFallback(
    async () => {
      const { rows: analysisRows } = await query(
        `INSERT INTO analysis_results (examination_id, steps, summary, completed_at)
         VALUES ($1, $2::jsonb, $3::jsonb, NOW())
         RETURNING id, steps, summary, completed_at`,
        [exam.id, JSON.stringify(DEFAULT_WORKFLOW_STEPS), JSON.stringify(summary)]
      );

      await query(
        `UPDATE examinations
         SET workflow_status = $1, original_hash = $2, updated_at = NOW()
         WHERE id = $3`,
        [nextWorkflowStatus, updatedHash, exam.id]
      );

      return analysisRows[0];
    },
    () =>
      localSaveAnalysisResult({
        examId: exam.id,
        steps: DEFAULT_WORKFLOW_STEPS,
        summary,
        nextWorkflowStatus,
        updatedHash,
      })
  );

  return {
    recordId: exam.record_id,
    sampleId: exam.sample_id,
    workflowStatus: nextWorkflowStatus,
    originalHash: updatedHash,
    analysis,
  };
}
