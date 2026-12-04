import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { User } from '../models/User.js';
import { PasswordOtp } from '../models/PasswordOtp.js';
import { signToken } from '../utils/jwt.js';
import { sendEmail } from '../services/emailService.js';
import { recordLog } from '../services/logService.js';

function pickFirstString(body, keys) {
  for (const key of keys) {
    if (typeof body[key] === 'string' && body[key].trim()) {
      return body[key].trim();
    }
  }
  return '';
}

function resolveFullName(body) {
  const direct = pickFirstString(body, ['name', 'fullName', 'full_name', 'username', 'userName']);
  if (direct) return direct;

  const first = pickFirstString(body, ['firstName', 'first_name']);
  const last = pickFirstString(body, ['lastName', 'last_name']);
  return `${first} ${last}`.trim();
}

function resolveEmail(body, query = {}) {
  const candidate =
    pickFirstString(body, ['email', 'emailAddress', 'email_address', 'userEmail', 'emailOrPhone']) ||
    String(query.email || '').trim();
  return candidate.includes('@') ? candidate.toLowerCase() : '';
}

function resolvePassword(body) {
  return pickFirstString(body, ['password', 'pass', 'userPassword', 'newPassword', 'new_password']);
}

function resolveOtp(body, query = {}) {
  return (
    pickFirstString(body, ['otp', 'code', 'token', 'resetToken', 'otpCode', 'otp_code']) ||
    String(query.otp || query.code || '').trim()
  );
}

export function buildAuthResponse(user, token) {
  const safeUser = user.toSafeJSON();
  return {
    token,
    accessToken: token,
    jwt: token,
    id: safeUser.id,
    name: safeUser.name,
    fullName: safeUser.fullName,
    email: safeUser.email,
    phone: safeUser.phone || '',
    role: safeUser.role,
    user: safeUser,
  };
}

export async function register(req, res, next) {
  try {
    const body = req.body || {};
    const fullName = resolveFullName(body) || 'Faruk Customer';
    const email = resolveEmail(body) || pickFirstString(body, ['email', 'emailOrPhone']).toLowerCase();
    const password = resolvePassword(body);
    const phone = pickFirstString(body, ['phone', 'phoneNumber', 'phone_number', 'mobile']);
    const firstName = pickFirstString(body, ['firstName', 'first_name']);
    const lastName = pickFirstString(body, ['lastName', 'last_name']);
    const preferredCategories = Array.isArray(body.preferredCategories)
      ? body.preferredCategories
      : Array.isArray(body.preferred_categories)
      ? body.preferred_categories
      : [];

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return res.status(409).json({ message: 'Email is already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: fullName,
      fullName,
      firstName,
      lastName,
      email,
      password: hashedPassword,
      phone,
      preferredCategories,
      role: 'USER',
      provider: 'LOCAL',
    });

    const token = signToken(user);
    await recordLog({ action: 'AUTH_REGISTER', message: `User registered: ${user.email}`, userId: user._id.toString() });

    return res.status(201).json(buildAuthResponse(user, token));
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const body = req.body || {};
    const rawIdentifier = pickFirstString(body, [
      'email',
      'emailOrPhone',
      'email_or_phone',
      'identifier',
      'username',
      'userName',
      'phone',
      'phoneNumber',
    ]);
    const password = resolvePassword(body);

    if (!rawIdentifier || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const identifier = rawIdentifier.trim();
    const isEmail = identifier.includes('@');
    const user = await User.findOne(
      isEmail
        ? { email: identifier.toLowerCase() }
        : { $or: [{ phone: identifier }, { email: identifier.toLowerCase() }] }
    );

    if (!user || user.isActive === false) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!user.password) {
      return res.status(401).json({ message: 'Please sign in with Google for this account' });
    }

    const matches = await bcrypt.compare(password, user.password);
    if (!matches) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = signToken(user);
    await recordLog({ action: 'AUTH_LOGIN', message: `User logged in: ${user.email}`, userId: user._id.toString() });

    return res.json(buildAuthResponse(user, token));
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const safeUser = req.user.toSafeJSON();
    return res.json({ ...safeUser, user: safeUser });
  } catch (err) {
    return next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const { name, fullName, phone, address, avatar, preferredCategories } = req.body || {};
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      {
        ...(name !== undefined ? { name } : {}),
        ...(fullName !== undefined ? { fullName } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(address !== undefined ? { address } : {}),
        ...(avatar !== undefined ? { avatar } : {}),
        ...(preferredCategories !== undefined ? { preferredCategories } : {}),
      },
      { new: true }
    ).select('-password');

    const safeUser = updated.toSafeJSON();
    return res.json({ ...safeUser, user: safeUser });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const body = req.body || {};
    const query = req.query || {};
    const email = resolveEmail(body, query);

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const user = await User.findOne({ email }).lean();
    if (!user) {
      return res.status(404).json({ message: 'No account found with that email' });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const otpDoc = await PasswordOtp.create({ email, otp, expiresAt });

    let delivery = { delivered: false };
    try {
      delivery = await sendEmail({
        to: email,
        subject: 'Faruk Fashion Password Reset OTP',
        text: `Your OTP code is ${otp}. It is valid for 10 minutes.`,
      });
    } catch (mailErr) {
      console.warn('[AuthController] OTP email error:', mailErr.message);
    }

    if (!delivery?.delivered) {
      if (process.env.NODE_ENV !== 'production') {
        console.log(`[DEV OTP] Password reset OTP for ${email}: ${otp}`);
        return res.json({
          message: 'OTP generated (check backend console in dev mode; fix SMTP/Resend for live email)',
          devOtp: otp,
        });
      }
      await PasswordOtp.deleteOne({ _id: otpDoc._id });
      return res.status(502).json({ message: 'Unable to send OTP email. Check mail configuration.' });
    }

    return res.json({
      message: 'OTP sent to your email',
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyOtp(req, res, next) {
  try {
    const body = req.body || {};
    const query = req.query || {};
    const otp = resolveOtp(body, query);
    const email = resolveEmail(body, query);

    if (!otp) {
      return res.status(400).json({ message: 'OTP is required' });
    }

    const lookup = email
      ? { email, otp, used: false, expiresAt: { $gt: new Date() } }
      : { otp, used: false, expiresAt: { $gt: new Date() } };

    const record = await PasswordOtp.findOne(lookup).sort({ createdAt: -1 });
    if (!record) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    return res.json({
      verified: true,
      valid: true,
      email: record.email,
      message: 'OTP verified successfully',
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const body = req.body || {};
    const query = req.query || {};
    const otp = resolveOtp(body, query);
    const newPassword = resolvePassword(body);
    let email = resolveEmail(body, query);

    if (!otp || !newPassword) {
      return res.status(400).json({ message: 'OTP and new password are required' });
    }

    const record = await PasswordOtp.findOne({
      ...(email ? { email } : {}),
      otp,
      used: false,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!record) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    email = record.email;
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await User.updateOne({ email }, { $set: { password: hashedPassword } });
    record.used = true;
    await record.save();

    return res.json({ message: 'Password reset successful' });
  } catch (err) {
    return next(err);
  }
}

export async function oauthExchange(req, res, next) {
  try {
    const { email, name, avatar, provider } = req.body || {};
    if (!email) {
      return res.status(400).json({ message: 'Email is required for OAuth exchange' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    let user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      const randomSecret = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
      user = await User.create({
        name: name || normalizedEmail.split('@')[0],
        fullName: name || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        password: randomSecret,
        avatar: avatar || '',
        provider: provider || 'GOOGLE',
        role: 'USER',
      });
    }

    const token = signToken(user);
    return res.json(buildAuthResponse(user, token));
  } catch (err) {
    return next(err);
  }
}