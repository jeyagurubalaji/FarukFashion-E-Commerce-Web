import { notifyContactMessage } from '../services/notificationService.js';
import { recordLog } from '../services/logService.js';

export async function submitContact(req, res, next) {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ message: 'Name, email, and message are required' });
    }

    await notifyContactMessage({ name, email, subject, message });
    await recordLog({
      action: 'CONTACT_SUBMITTED',
      message: `Contact form submitted by ${email}`,
      meta: { name, email, subject },
    });

    return res.status(201).json({ message: 'Message sent successfully' });
  } catch (err) {
    return next(err);
  }
}
