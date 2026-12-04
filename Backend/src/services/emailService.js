import nodemailer from 'nodemailer';

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (!host || !user || !pass) {
    return null;
  }
  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  });
}

async function sendViaResend({ to, subject, text, html }) {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) return { delivered: false, reason: 'RESEND_API_KEY missing' };

  const fromAddress =
    process.env.MAIL_FROM && !process.env.MAIL_FROM.includes('jgbalajinfinity006@gmail.com')
      ? process.env.MAIL_FROM
      : 'Faruk Fashion <onboarding@resend.dev>';

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [to],
      subject,
      text: text || '',
      html: html || `<p>${text || ''}</p>`,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    const isSandboxRecipientError =
      response.status === 403 && details.includes('only send testing emails to your own email address');

    if (isSandboxRecipientError) {
      console.warn(`[EmailService] Resend sandbox skipped non-verified recipient (${to}): ${details}`);
      return { delivered: false, transport: 'resend', skippedSandbox: true, reason: details };
    }

    throw new Error(`Resend API error (${response.status}): ${details}`);
  }

  return { delivered: true, transport: 'resend' };
}

export async function sendEmail({ to, subject, text, html }) {
  if (!to) {
    return { delivered: false, reason: 'Missing recipient email' };
  }

  const fromAddress = process.env.MAIL_FROM || `Faruk Fashion <${process.env.SMTP_USER || 'onboarding@resend.dev'}>`;
  const transporter = createTransporter();

  if (transporter) {
    try {
      await transporter.sendMail({
        from: fromAddress,
        to,
        subject,
        text,
        html,
      });
      return { delivered: true, transport: 'smtp' };
    } catch (smtpError) {
      console.warn('[EmailService] SMTP failed:', smtpError.message);
      return sendViaResend({ to, subject, text, html });
    }
  }

  const resendResult = await sendViaResend({ to, subject, text, html });
  if (resendResult.delivered || resendResult.skippedSandbox) {
    return resendResult;
  }

  console.warn('[EmailService] No email transport configured (SMTP or RESEND_API_KEY required)');
  return { delivered: false, reason: 'Email transport not configured' };
}