import { closePool, query } from '../config/db.js';
import { computeRecordSha256 } from '../utils/canonicalHash.js';

const DEMO_USER_ID = process.env.SEED_USER_ID || '00000000-0000-0000-0000-000000000001';

const SEED_RECORDS = [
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

async function seed() {
  for (const item of SEED_RECORDS) {
    const originalHash = computeRecordSha256(item);
    await query(
      `INSERT INTO examinations (
         record_id, user_id, sample_id, workflow_status,
         verification_status, is_demonstration_record, original_hash, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (record_id) DO NOTHING`,
      [
        item.recordId,
        DEMO_USER_ID,
        item.sampleId,
        item.workflowStatus,
        item.verificationStatus,
        item.isDemonstrationRecord,
        originalHash,
        item.createdAt,
      ]
    );
  }
  console.log('Demo seed records inserted.');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
