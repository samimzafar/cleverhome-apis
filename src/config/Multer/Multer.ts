import multer from 'multer';
import path from 'path';
import { Request, Response, NextFunction } from 'express';

// Create a custom error handler middleware for multer
export const handleMulterError = (err: any, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    // A Multer error occurred when uploading
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File size must be less than 5MB' });
    }
    return res.status(400).json({ error: err.message });
  } else if (err) {
    // An unknown error occurred when uploading
    return res.status(400).json({ error: err.message });
  }
  next();
};

export const upload = multer({
  storage: multer.memoryStorage(), // ✅ We'll upload manually using buffer
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPEG/PNG images allowed'));
  },
});