import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

function createTestStripPngBuffer(withReferenceCard = true) {
  const pyCode = [
    'import cv2, numpy as np, base64',
    'img = np.full((340, 480, 3), (226, 232, 240), dtype=np.uint8)',
    withReferenceCard
      ? 'cv2.rectangle(img, (28, 44), (178, 294), (15, 23, 42), -1); cv2.rectangle(img, (34, 50), (172, 288), (255, 255, 255), -1); cv2.rectangle(img, (42, 58), (100, 164), (250, 248, 248), -1); cv2.rectangle(img, (106, 58), (164, 164), (160, 155, 150), -1); cv2.rectangle(img, (42, 172), (100, 278), (200, 130, 10), -1); cv2.rectangle(img, (106, 172), (164, 278), (93, 24, 190), -1)'
      : 'pass',
    `cx = ${withReferenceCard ? 225 : 140}`,
    'cv2.rectangle(img, (cx, 36), (cx + 200, 304), (255, 255, 255), -1)',
    'cv2.rectangle(img, (cx, 36), (cx + 200, 304), (100, 116, 139), 3)',
    'cv2.rectangle(img, (cx + 42, 74), (cx + 158, 82), (27, 27, 153), -1)',
    'cv2.rectangle(img, (cx + 42, 162), (cx + 158, 170), (28, 28, 185), -1)',
    'cv2.rectangle(img, (cx + 42, 206), (cx + 158, 214), (28, 28, 185), -1)',
    'cv2.rectangle(img, (cx + 42, 250), (cx + 158, 258), (28, 28, 185), -1)',
    'ok, buf = cv2.imencode(".png", img)',
    'assert ok',
    'print(base64.b64encode(buf.tobytes()).decode())',
  ].join('; ');

  const b64 = execFileSync('python', ['-c', pyCode], { encoding: 'utf8' }).trim();
  return Buffer.from(b64, 'base64');
}

test('End-to-end Next Gen pipeline: login, Reference Card & Fallback calibration, 5-stage OpenCV CIELAB, tamper simulation, and verification', async () => {
  const app = createApp();
  const server = app.listen(0);
  const createdIds = [];
  let uploadedUserDir = null;

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api/v1`;

    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);

    // 2. Login as tester1 / chromoguard123
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ testerId: 'tester1', password: 'chromoguard123' }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.ok(loginBody.accessToken);
    uploadedUserDir = path.join(UPLOADS_DIR, loginBody.user.id);
    const authHeaders = { Authorization: `Bearer ${loginBody.accessToken}` };

    // 3. Upload & analyze Reference Card sample
    const refForm = new FormData();
    refForm.append('sampleId', 'E2E-REFCARD-01');
    refForm.append(
      'image',
      new Blob([createTestStripPngBuffer(true)], { type: 'image/png' }),
      'ref-card.png'
    );

    const refCreateRes = await fetch(`${baseUrl}/examinations`, {
      method: 'POST',
      headers: authHeaders,
      body: refForm,
    });
    assert.equal(refCreateRes.status, 201);
    const refRecordId = (await refCreateRes.json()).record.recordId;
    createdIds.push(refRecordId);

    const refAnalyzeRes = await fetch(`${baseUrl}/examinations/${refRecordId}/analyze`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(refAnalyzeRes.status, 200);
    const refAnalyzeBody = await refAnalyzeRes.json();
    assert.equal(refAnalyzeBody.analysis.steps.length, 5);
    assert.equal(
      refAnalyzeBody.analysis.summary.cielab.calibration.mode,
      'Reference Card Calibrated'
    );
    assert.equal(refAnalyzeBody.analysis.summary.cielab.quality.passed, true);
    assert.equal(refAnalyzeBody.analysis.summary.cielab.panels.length, 4);
    assert.ok(refAnalyzeBody.analysis.summary.annotatedImageUrl);

    // 4. Upload & analyze Cassette-Only Fallback sample
    const fbForm = new FormData();
    fbForm.append('sampleId', 'E2E-FALLBACK-01');
    fbForm.append(
      'image',
      new Blob([createTestStripPngBuffer(false)], { type: 'image/png' }),
      'fallback.png'
    );

    const fbCreateRes = await fetch(`${baseUrl}/examinations`, {
      method: 'POST',
      headers: authHeaders,
      body: fbForm,
    });
    assert.equal(fbCreateRes.status, 201);
    const fbRecordId = (await fbCreateRes.json()).record.recordId;
    createdIds.push(fbRecordId);

    const fbAnalyzeRes = await fetch(`${baseUrl}/examinations/${fbRecordId}/analyze`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(fbAnalyzeRes.status, 200);
    const fbAnalyzeBody = await fbAnalyzeRes.json();
    assert.equal(
      fbAnalyzeBody.analysis.summary.cielab.calibration.mode,
      'Cassette White-Point Fallback'
    );

    // 5. Report & History
    const reportRes = await fetch(`${baseUrl}/examinations/${refRecordId}`, {
      headers: authHeaders,
    });
    assert.equal(reportRes.status, 200);
    const reportBody = await reportRes.json();
    assert.ok(reportBody.record.latestAnalysis?.summary?.cielab);

    const historyRes = await fetch(`${baseUrl}/examinations`, { headers: authHeaders });
    assert.equal(historyRes.status, 200);
    const historyBody = await historyRes.json();
    assert.ok(historyBody.records.some((r) => r.recordId === refRecordId));

    // 6. Verify Match -> Simulate 1-Byte Tamper -> Mismatch -> Reset -> Match
    const verifyOkRes = await fetch(`${baseUrl}/examinations/${refRecordId}/verify`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(verifyOkRes.status, 200);
    const verifyOkBody = await verifyOkRes.json();
    assert.equal(verifyOkBody.verification.isMatch, true);
    assert.match(verifyOkBody.verification.expectedHash, /^.{4}••••.{4}$/);
    assert.match(verifyOkBody.verification.recalculatedHash, /^.{4}••••.{4}$/);

    const tamperRes = await fetch(`${baseUrl}/examinations/${refRecordId}/tamper`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'tamper' }),
    });
    assert.equal(tamperRes.status, 200);
    assert.equal((await tamperRes.json()).tampered, true);

    const verifyFailRes = await fetch(`${baseUrl}/examinations/${refRecordId}/verify`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(verifyFailRes.status, 200);
    const verifyFailBody = await verifyFailRes.json();
    assert.equal(verifyFailBody.verification.isMatch, false);
    assert.equal(verifyFailBody.verification.verificationStatus, 'Mismatch Detected');

    const resetRes = await fetch(`${baseUrl}/examinations/${refRecordId}/tamper`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset' }),
    });
    assert.equal(resetRes.status, 200);
    assert.equal((await resetRes.json()).tampered, false);

    const verifyRestoredRes = await fetch(`${baseUrl}/examinations/${refRecordId}/verify`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(verifyRestoredRes.status, 200);
    assert.equal((await verifyRestoredRes.json()).verification.isMatch, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (uploadedUserDir) {
      for (const id of createdIds) {
        await fs.unlink(path.join(uploadedUserDir, `${id}.png`)).catch(() => {});
        await fs.unlink(path.join(uploadedUserDir, `${id}-annotated.png`)).catch(() => {});
      }
    }
  }
});
