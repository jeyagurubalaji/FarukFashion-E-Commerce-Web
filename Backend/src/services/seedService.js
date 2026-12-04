import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';

export async function ensureDefaultAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (!adminEmail || !adminPassword) {
    return;
  }

  const hashedPassword = await bcrypt.hash(String(adminPassword), 10);
  const existing = await User.findOne({ email: adminEmail }).lean();

  if (existing) {
    if (process.env.NODE_ENV !== 'production') {
      await User.updateOne(
        { _id: existing._id },
        {
          $set: {
            name: existing.name || existing.fullName || process.env.ADMIN_NAME || 'Faruk Admin',
            fullName: existing.fullName || existing.name || process.env.ADMIN_NAME || 'Faruk Admin',
            password: hashedPassword,
            role: 'ADMIN',
            isActive: true,
          },
        }
      );
      console.log(`Updated dev admin account for ${adminEmail}`);
    }
    return;
  }

  await User.create({
    name: process.env.ADMIN_NAME || 'Faruk Admin',
    fullName: process.env.ADMIN_NAME || 'Faruk Admin',
    email: adminEmail,
    password: hashedPassword,
    role: 'ADMIN',
    provider: 'LOCAL',
  });
  console.log(`Seeded admin account for ${adminEmail}`);
}
