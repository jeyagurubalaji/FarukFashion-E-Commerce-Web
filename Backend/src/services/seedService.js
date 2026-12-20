import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';

export async function ensureDefaultAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (!adminEmail || !adminPassword) {
    return;
  }

  const hashedPassword = await bcrypt.hash(String(adminPassword), 10);
  const adminName = process.env.ADMIN_NAME || 'Faruk Admin';
  const existing = await User.findOne({ email: adminEmail }).lean();

  if (existing) {
    await User.updateOne(
      { _id: existing._id },
      {
        $set: {
          name: existing.name || existing.fullName || adminName,
          fullName: existing.fullName || existing.name || adminName,
          password: hashedPassword,
          role: 'ADMIN',
          roles: ['ADMIN'],
          isActive: true,
        },
      }
    );
    console.log(`Synced admin account for ${adminEmail}`);
    return;
  }

  await User.create({
    name: adminName,
    fullName: adminName,
    email: adminEmail,
    password: hashedPassword,
    role: 'ADMIN',
    roles: ['ADMIN'],
    provider: 'LOCAL',
    isActive: true,
  });
  console.log(`Seeded admin account for ${adminEmail}`);
}