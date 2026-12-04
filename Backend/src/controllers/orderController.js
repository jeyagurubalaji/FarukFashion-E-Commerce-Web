import crypto from 'crypto';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { getRazorpayClient } from '../config/razorpay.js';
import { notifyOrderCreated } from '../services/notificationService.js';
import { recordLog } from '../services/logService.js';

export async function createOrder(req, res, next) {
  try {
    const {
      items = [],
      shippingAddress = {},
      paymentMethod = 'COD',
      discount = 0,
      shippingFee = 0,
      gstAmount = 0,
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Order items cannot be empty' });
    }

    const productIds = items.map((i) => i.productId || i._id || i.id).filter(Boolean);
    const dbProducts = productIds.length
      ? await Product.find({ _id: { $in: productIds } }).lean()
      : [];
    const productMap = new Map(dbProducts.map((p) => [String(p._id), p]));

    const normalizedItems = items.map((item) => {
      const pid = String(item.productId || item._id || item.id || '');
      const dbProd = productMap.get(pid);
      const unitPrice = Number(item.price ?? dbProd?.price ?? 0);
      const quantity = Math.max(1, Number(item.quantity || 1));
      return {
        ...item,
        productId: item.productId || dbProd?._id,
        name: item.name || dbProd?.name || 'Product',
        price: unitPrice,
        quantity,
      };
    });

    const subtotal = normalizedItems.reduce(
      (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
      0
    );

    const computedGst =
      Number(gstAmount) > 0
        ? Number(gstAmount)
        : normalizedItems.reduce((sum, item) => {
            const pid = String(item.productId || item._id || item.id || '');
            const gstRate = Number(item.gstPercentage ?? productMap.get(pid)?.gstPercentage ?? 0);
            return sum + (Number(item.price || 0) * Number(item.quantity || 1) * gstRate) / 100;
          }, 0);

    const totalAmount = Math.max(
      0,
      Math.round(subtotal + computedGst + Number(shippingFee || 0) - Number(discount || 0))
    );

    if (totalAmount <= 0) {
      return res.status(400).json({ message: 'Order total must be greater than ₹0' });
    }

    const order = await Order.create({
      user: req.user._id,
      items: normalizedItems,
      shippingAddress,
      paymentMethod,
      paymentStatus: 'PENDING',
      subtotal,
      discount: Number(discount || 0),
      shippingFee: Number(shippingFee || 0),
      totalAmount,
    });

    try {
      await notifyOrderCreated(order, req.user);
    } catch (notifyErr) {
      console.warn('[OrderController] Notification warning:', notifyErr.message);
    }

    await recordLog({
      action: 'ORDER_CREATED',
      message: `Order ${order._id} created by ${req.user.email}`,
      userId: req.user._id.toString(),
    });

    const responsePayload = {
      ...order.toObject(),
      orderId: order._id,
      orderNumber: order.orderNumber || String(order._id).slice(-8).toUpperCase(),
    };

    if (paymentMethod === 'RAZORPAY') {
      if (totalAmount < 1) {
        return res.status(400).json({ message: 'Minimum order amount for Razorpay is ₹1' });
      }
      try {
        const razorpay = getRazorpayClient();
        const rpOrder = await razorpay.orders.create({
          amount: Math.round(totalAmount * 100),
          currency: 'INR',
          receipt: `order_${order._id}`,
        });
        await Order.findByIdAndUpdate(order._id, { razorpayOrderId: rpOrder.id });
        responsePayload.razorpayOrderId = rpOrder.id;
        responsePayload.amount = rpOrder.amount;
        responsePayload.currency = rpOrder.currency;
        responsePayload.keyId = process.env.RAZORPAY_KEY_ID;
      } catch (rpErr) {
        console.error('[OrderController] Razorpay order creation failed:', rpErr);
        responsePayload.mock = true;
      }
    }

    return res.status(201).json(responsePayload);
  } catch (err) {
    return next(err);
  }
}

export async function getMyOrders(req, res, next) {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    return res.json(orders);
  } catch (err) {
    return next(err);
  }
}

export async function createRazorpayOrder(req, res, next) {
  try {
    const { orderId, amount } = req.body;
    const razorpay = getRazorpayClient();

    let amountInRupees = Number(amount);
    if (orderId) {
      const existingOrder = await Order.findById(orderId);
      if (!existingOrder) {
        return res.status(404).json({ message: 'Order not found' });
      }
      amountInRupees = existingOrder.totalAmount;
    }

    if (!amountInRupees || amountInRupees < 1) {
      return res.status(400).json({ message: 'Valid amount (minimum ₹1) is required' });
    }

    const rpOrder = await razorpay.orders.create({
      amount: Math.round(amountInRupees * 100),
      currency: 'INR',
      receipt: `order_${orderId || Date.now()}`,
    });

    if (orderId) {
      await Order.findByIdAndUpdate(orderId, { razorpayOrderId: rpOrder.id });
    }

    return res.json({
      razorpayOrderId: rpOrder.id,
      amount: rpOrder.amount,
      currency: rpOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyRazorpayPayment(req, res, next) {
  try {
    const {
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    const rpOrderId = razorpayOrderId || razorpay_order_id;
    const rpPaymentId = razorpayPaymentId || razorpay_payment_id;
    const rpSignature = razorpaySignature || razorpay_signature;

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return res.status(500).json({ message: 'RAZORPAY_KEY_SECRET is not configured' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${rpOrderId}|${rpPaymentId}`)
      .digest('hex');

    if (expectedSignature !== rpSignature) {
      return res.status(400).json({ verified: false, message: 'Payment signature verification failed' });
    }

    const updatedOrder = await Order.findOneAndUpdate(
      orderId ? { _id: orderId } : { razorpayOrderId: rpOrderId },
      {
        paymentStatus: 'PAID',
        orderStatus: 'CONFIRMED',
        razorpayOrderId: rpOrderId,
        razorpayPaymentId: rpPaymentId,
        razorpaySignature: rpSignature,
      },
      { new: true }
    );

    return res.json({ verified: true, order: updatedOrder });
  } catch (err) {
    return next(err);
  }
}