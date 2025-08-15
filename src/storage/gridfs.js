import { GridFsStorage } from 'multer-gridfs-storage';
import multer from 'multer';
import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import mime from 'mime-types';

const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  'image/png',
  'image/jpeg',
  'text/plain'
]);

export function makeStorage(mongoUri) {
  const storage = new GridFsStorage({
    url: mongoUri,
    file: (req, file) => {
      if (!ALLOWED_MIME.has(file.mimetype)) {
        return null; // will trigger Multer error
      }
      const bucketName = req.baseUrl.includes('assignments') ? 'assignments' : 'notes';
      return {
        bucketName,
        filename: `${uuidv4()}.${mime.extension(file.mimetype) || 'bin'}`,
        metadata: { original: file.originalname, uploadedBy: req?.session?.user?.email }
      };
    }
  });
  return multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });
}

export function openBucket(bucketName = 'notes') {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName });
}