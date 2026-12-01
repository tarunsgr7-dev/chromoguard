import { AppError } from '../utils/AppError.js';

/**
 * Validates that sampleId is a non-empty string within reasonable length bounds.
 */
export function validateCreateExamination(req, _res, next) {
  const sampleId = typeof req.body?.sampleId === 'string' ? req.body.sampleId.trim() : '';

  if (!sampleId) {
    return next(
      new AppError('Sample ID is required.', 400, 'VALIDATION_ERROR', { field: 'sampleId' })
    );
  }

  if (sampleId.length > 128) {
    return next(
      new AppError('Sample ID must be 128 characters or fewer.', 400, 'VALIDATION_ERROR', {
        field: 'sampleId',
      })
    );
  }

  req.body.sampleId = sampleId;
  next();
}

/**
 * Validates the :recordId route parameter.
 */
export function validateRecordIdParam(req, _res, next) {
  const recordId = typeof req.params?.recordId === 'string' ? req.params.recordId.trim() : '';
  if (!recordId || recordId.length > 64) {
    return next(new AppError('Invalid recordId parameter.', 400, 'VALIDATION_ERROR'));
  }
  req.params.recordId = recordId;
  next();
}
