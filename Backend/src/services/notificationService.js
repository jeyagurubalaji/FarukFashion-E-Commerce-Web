import { sendEmail } from './emailService.js';

export async function notifyOrderCreated(order, user) {
  if (!user?.email) return { delivered: false, reason: 'No user email' };

  return sendEmail({
    to: user.email,
    subject: `Order Confirmed - ${order.orderNumber || order._id}`,
    text: `Thank you for shopping with Faruk Fashion. Your order ${order.orderNumber || order._id} for ₹${order.totalAmount} has been placed.`,
  });
}

export async function notifyContactMessage(contactPayload) {
  const adminTarget = process.env.SMTP_USER || process.env.MAIL_FROM || 'jgbalajinfinity006@gmail.com';
  return sendEmail({
    to: adminTarget,
    subject: `Contact Inquiry: ${contactPayload.subject || 'New Message'}`,
    text: `From: ${contactPayload.name} (${contactPayload.email})\n\n${contactPayload.message}`,
  });
}