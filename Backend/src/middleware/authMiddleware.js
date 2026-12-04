import { verifyToken } from '../utils/jwt.js';
import { User } from '../models/User.js';

export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication token missing' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

export function adminOnly(req, res, next) {
  const role = String(req.user?.role || '').toUpperCase();
  if (!req.user || (role !== 'ADMIN' && role !== 'ROLE_ADMIN')) {
    return res.status(403).json({ message: 'Admin privileges required' });
  }
  return next();
}
