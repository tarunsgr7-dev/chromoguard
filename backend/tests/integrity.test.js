import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicPayload,
  computeBufferSha256,
  computeRecordSha256,
} from '../src/utils/canonicalHash.js';

test('buildDeterministicPayload produces canonical JSON matching frontend field order', () => {
  const payload = buildDeterministicPayload({
    recordId: 'DEMO-REC-1001',
    sampleId: 'DEMO-SAMPLE-01',
    createdAt: '2026-12-01T09:15:00.000Z',
    workflowStatus: 'Demonstration Workflow Completed',
    isDemonstrationRecord: true,
  });

  assert.equal(
    payload,
    '{"createdAt":"2026-12-01T09:15:00.000Z","isDemonstrationRecord":true,"recordId":"DEMO-REC-1001","sampleId":"DEMO-SAMPLE-01","workflowStatus":"Demonstration Workflow Completed"}'
  );
});

test('computeRecordSha256 is deterministic and detects record tampering', () => {
  const record = {
    createdAt: '2026-12-01T09:15:00.000Z',
    isDemonstrationRecord: true,
    recordId: 'DEMO-REC-1001',
    sampleId: 'DEMO-SAMPLE-01',
    workflowStatus: 'Demonstration Workflow Completed',
  };

  const hash1 = computeRecordSha256(record);
  const hash2 = computeRecordSha256({ ...record });
  const tamperedHash = computeRecordSha256({ ...record, sampleId: 'DEMO-SAMPLE-99' });

  assert.equal(hash1.length, 64);
  assert.equal(hash1, hash2);
  assert.notEqual(hash1, tamperedHash);
});

test('computeBufferSha256 computes a 64-char hex SHA-256 digest', () => {
  const digest = computeBufferSha256(Buffer.from('chromaguard-test-image'));
  assert.match(digest, /^[a-f0-9]{64}$/);
});
