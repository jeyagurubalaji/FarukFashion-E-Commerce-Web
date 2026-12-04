import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { User } from '../models/User.js';
import { signToken } from '../utils/jwt.js';
import { recordLog } from '../services/logService.js';

function getGoogleConfig(req) {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env['client-id'];
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env['client-secret'];
  const defaultRedirectUri = `${req.protocol}://${req.get('host')}/api/oauth2/callback/google`;
  const redirectUri = process.env.GOOGLE_CALLBACK_URL || defaultRedirectUri;
  return { clientId, clientSecret, redirectUri };
}

export function startGoogleOAuth(req, res) {
  const { clientId, redirectUri } = getGoogleConfig(req);
  if (!clientId) {
    return res.status(500).json({ message: 'GOOGLE_CLIENT_ID is not configured' });
  }

  const state = crypto.randomBytes(16).toString('hex');
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'offline',
    prompt: 'select_account',
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}

export async function handleGoogleCallback(req, res, next) {
  try {
    const { code, error } = req.query;
    const frontendCallback =
      process.env.OAUTH_CALLBACK_URL ||
      `${(process.env.FRONTEND_URL || 'http://localhost:3000').split(',')[0].trim()}/oauth/callback`;

    if (error || !code) {
      const target = new URL(frontendCallback);
      target.searchParams.set('error', String(error || 'oauth_failed'));
      return res.redirect(target.toString());
    }

    const { clientId, clientSecret, redirectUri } = getGoogleConfig(req);
    if (!clientId || !clientSecret) {
      return res.status(500).json({ message: 'Google OAuth credentials are not configured' });
    }

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) {
      return res.status(400).json({ message: 'Failed to exchange Google authorization code', details: tokenData });
    }

    const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await userInfoResponse.json();

    if (!userInfoResponse.ok || !profile.email) {
      return res.status(400).json({ message: 'Failed to fetch Google user profile' });
    }

    const normalizedEmail = String(profile.email).toLowerCase().trim();
    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      const randomPassword = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
      const displayName = profile.name || normalizedEmail.split('@')[0];
      user = await User.create({
        name: displayName,
        fullName: displayName,
        firstName: profile.given_name || '',
        lastName: profile.family_name || '',
        email: normalizedEmail,
        password: randomPassword,
        avatar: profile.picture || '',
        provider: 'GOOGLE',
        role: 'USER',
      });
    } else if (profile.picture && !user.avatar) {
      await User.updateOne({ _id: user._id }, { $set: { avatar: profile.picture } });
    }

    const jwtToken = signToken(user);
    const safeUser = user.toSafeJSON();
    await recordLog({ action: 'OAUTH_GOOGLE_LOGIN', message: `Google OAuth login: ${user.email}`, userId: user._id.toString() });

    const redirectUrl = new URL(frontendCallback);
    redirectUrl.searchParams.set('token', jwtToken);
    redirectUrl.searchParams.set('accessToken', jwtToken);
    redirectUrl.searchParams.set('id', safeUser.id || '');
    redirectUrl.searchParams.set('email', safeUser.email || '');
    redirectUrl.searchParams.set('name', safeUser.name || '');
    redirectUrl.searchParams.set('fullName', safeUser.fullName || '');
    redirectUrl.searchParams.set('role', safeUser.role || 'USER');
    redirectUrl.searchParams.set('user', Buffer.from(JSON.stringify(safeUser)).toString('base64'));

    return res.redirect(redirectUrl.toString());
  } catch (err) {
    return next(err);
  }
}
