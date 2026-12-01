import {
  createExamination,
  getExaminationByRecordId,
  listExaminations,
} from '../services/examinationService.js';
import { runExaminationAnalysis } from '../services/analysisService.js';
import {
  simulateRecordTamper,
  verifyExaminationIntegrity,
} from '../services/integrityService.js';

export async function createExaminationHandler(req, res, next) {
  try {
    const record = await createExamination({
      userId: req.user.id,
      sampleId: req.body.sampleId,
      file: req.file || null,
    });
    res.status(201).json({ record });
  } catch (err) {
    next(err);
  }
}

export async function listExaminationsHandler(req, res, next) {
  try {
    const records = await listExaminations({
      userId: req.user.id,
      limit: req.query.limit,
      offset: req.query.offset,
    });
    res.json({ records });
  } catch (err) {
    next(err);
  }
}

export async function getExaminationHandler(req, res, next) {
  try {
    const record = await getExaminationByRecordId({
      recordId: req.params.recordId,
      userId: req.user.id,
    });
    res.json({ record });
  } catch (err) {
    next(err);
  }
}

export async function analyzeExaminationHandler(req, res, next) {
  try {
    const result = await runExaminationAnalysis({
      recordId: req.params.recordId,
      userId: req.user.id,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function verifyExaminationHandler(req, res, next) {
  try {
    const verification = await verifyExaminationIntegrity({
      recordId: req.params.recordId,
      userId: req.user.id,
    });
    res.json({ verification });
  } catch (err) {
    next(err);
  }
}

export async function tamperExaminationHandler(req, res, next) {
  try {
    const action = req.body?.action === 'reset' ? 'reset' : 'tamper';
    const result = await simulateRecordTamper({
      recordId: req.params.recordId,
      userId: req.user.id,
      action,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}
