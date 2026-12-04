import multer from 'multer';
import path from 'path';

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    cb(null, 'uploads');
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname);
    const base = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    cb(null, `${Date.now()}_${base}${ext}`);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

export function handleFileUpload(req, res) {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded' });
  }
  const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
  return res.status(201).json({
    filename: req.file.filename,
    url: fileUrl,
    path: `/uploads/${req.file.filename}`,
  });
}
