import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_EXT_REGEX = /\.(jpe?g|png)$/i;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadBytes,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const validMime = ALLOWED_MIME_TYPES.has((file.mimetype || '').toLowerCase());
    const validExt = ALLOWED_EXT_REGEX.test(file.originalname || '');

    if (!validMime && !validExt) {
      cb(
        new AppError(
          'Unsupported file format. Please upload a JPG, JPEG, or PNG image.',
          400,
          'INVALID_FILE_TYPE'
        )
      );
      return;
    }

    cb(null, true);
  },
});

export const uploadSingleImage = upload.single('image');
