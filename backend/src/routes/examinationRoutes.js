import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';
import {
  validateCreateExamination,
  validateRecordIdParam,
} from '../middleware/validateRequest.js';
import {
  analyzeExaminationHandler,
  createExaminationHandler,
  getExaminationHandler,
  listExaminationsHandler,
  tamperExaminationHandler,
  verifyExaminationHandler,
} from '../controllers/examinationController.js';

const router = Router();

router.use(requireAuth);

router.get('/', listExaminationsHandler);
router.post('/', uploadSingleImage, validateCreateExamination, createExaminationHandler);
router.get('/:recordId', validateRecordIdParam, getExaminationHandler);
router.post('/:recordId/analyze', validateRecordIdParam, analyzeExaminationHandler);
router.post('/:recordId/verify', validateRecordIdParam, verifyExaminationHandler);
router.post('/:recordId/tamper', validateRecordIdParam, tamperExaminationHandler);

export default router;
