const crypto = require('node:crypto');
const { User, Contact, Deal } = require('../models');
const {
  AMOUNT_PLAN_MAP,
  ACTIVE_STATUSES,
  PAID_PLANS,
  effectivePlan,
  limitsForUser,
  isPaidPlan,
  limitEnforcementEnabled,
} = require('../config/plans');

// Stripe recommends a five minute tolerance so a captured request cannot be
// replayed later.
const SIGNATURE_TOLERANCE_SECONDS = 300;

function parseSignatureHeader(header) {
  const parts = {};
  for (const item of String(header || '').split(',')) {
    const separator = item.indexOf('=');
    if (separator === -1) continue;
    const key = item.slice(0, separator).trim();
    const value = item.slice(separator + 1).trim();
    if (!key || !value) continue;
    if (!parts[key]) parts[key] = [];
    parts[key].push(value);
  }
  return parts;
}

// Verifies a `stripe-signature` header against the raw request body.
// Implemented directly with node:crypto so the app needs no extra dependency.
function verifyWebhookSignature(rawBody, header, secret, now = Date.now()) {
  if (!Buffer.isBuffer(rawBody) || !secret) return false;

  const { t, v1 } = parseSignatureHeader(header);
  const timestamp = Number(t?.[0]);
  if (!Number.isInteger(timestamp)) return false;
  if (Math.abs(Math.floor(now / 1000) - timestamp) > SIGNATURE_TOLERANCE_SECONDS) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(Buffer.concat([Buffer.from(`${timestamp}.`, 'utf8'), rawBody]))
    .digest();

  return (v1 || []).some((signature) => {
    const provided = Buffer.from(signature, 'hex');
    return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
  });
}

function planFromPriceId(priceId) {
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRICE_STARTER) return 'starter';
  if (priceId === process.env.STRIPE_PRICE_PRO) return 'pro';
  return null;
}

function planFromAmount(amount) {
  const key = Number(amount);
  if (!Number.isFinite(key)) return null;
  return AMOUNT_PLAN_MAP[key] || null;
}

// Resolution order: explicit metadata, then a configured price id, then the
// amount. The amount fallback is what makes the existing payment links work
// without any dashboard changes.
function resolvePlan(object) {
  const metadataPlan = object?.metadata?.plan;
  if (PAID_PLANS.includes(metadataPlan)) return metadataPlan;

  const item = object?.items?.data?.[0];
  const fromPrice = planFromPriceId(item?.price?.id);
  if (fromPrice) return fromPrice;

  return planFromAmount(
    object?.amount_total ?? object?.amount_paid ?? item?.price?.unit_amount
  );
}

async function findUserForEvent(object) {
  const reference = object?.client_reference_id ?? object?.metadata?.userId;
  if (reference && /^\d+$/.test(String(reference))) {
    const user = await User.findByPk(Number(reference));
    if (user) return user;
  }

  const email = object?.customer_details?.email || object?.customer_email;
  if (email) {
    const user = await User.findOne({
      where: { email: String(email).trim().toLowerCase() },
    });
    if (user) return user;
  }

  if (typeof object?.customer === 'string') {
    return User.findOne({ where: { stripeCustomerId: object.customer } });
  }

  return null;
}

function customerPatch(object) {
  const patch = {};
  if (typeof object?.customer === 'string') patch.stripeCustomerId = object.customer;
  if (typeof object?.subscription === 'string') patch.stripeSubscriptionId = object.subscription;
  return patch;
}

// Card payments settle before the event arrives, but asynchronous methods can
// complete a session while it is still unpaid, so never grant on those.
function isPaidSession(session) {
  return session?.payment_status === 'paid' || session?.payment_status === 'no_payment_required';
}

async function applyEvent(event) {
  const type = event?.type;
  const object = event?.data?.object || {};

  if (type === 'checkout.session.completed') {
    if (!isPaidSession(object)) return { handled: false, reason: 'session is not paid yet' };

    const user = await findUserForEvent(object);
    if (!user) return { handled: false, reason: 'no matching user' };

    const plan = resolvePlan(object);
    if (!plan) return { handled: false, reason: 'no plan could be resolved' };

    await user.update({
      plan,
      subscriptionStatus: 'active',
      ...customerPatch(object),
    });
    return { handled: true, plan };
  }

  if (type === 'customer.subscription.created' || type === 'customer.subscription.updated') {
    const user = await findUserForEvent(object);
    if (!user) return { handled: false, reason: 'no matching user' };

    const status = object.status || 'active';
    const plan = resolvePlan(object);
    const patch = {
      subscriptionStatus: status,
      ...customerPatch({ ...object, subscription: object.id }),
    };
    // An incomplete or past due subscription must not move an account onto a
    // paid plan; it becomes paid once Stripe reports an active one.
    if (plan && ACTIVE_STATUSES.includes(status)) patch.plan = plan;
    if (object.current_period_end) {
      patch.currentPeriodEnd = new Date(Number(object.current_period_end) * 1000);
    }

    await user.update(patch);
    return { handled: true, plan: patch.plan || user.plan };
  }

  if (type === 'customer.subscription.deleted') {
    const user = (await findUserForEvent(object))
      || (object.id ? await User.findOne({ where: { stripeSubscriptionId: object.id } }) : null);
    if (!user) return { handled: false, reason: 'no matching user' };

    await user.update({ plan: 'free', subscriptionStatus: 'canceled' });
    return { handled: true, plan: 'free' };
  }

  if (type === 'invoice.payment_failed') {
    const user = await findUserForEvent(object);
    if (!user) return { handled: false, reason: 'no matching user' };

    await user.update({ subscriptionStatus: 'past_due' });
    return { handled: true, status: 'past_due' };
  }

  return { handled: false, reason: 'event type not handled' };
}

async function handleWebhook(req, res) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return res.status(503).json({ error: 'Billing is not configured on this server' });
  }

  const rawBody = Buffer.isBuffer(req.body) ? req.body : null;
  if (!rawBody || !verifyWebhookSignature(rawBody, req.headers['stripe-signature'], secret)) {
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Invalid webhook payload' });
  }

  try {
    const result = await applyEvent(event);
    return res.json({ received: true, ...result });
  } catch (error) {
    console.error('Stripe webhook failed:', error.message);
    // A 500 tells Stripe to retry, which is what we want on a transient error.
    return res.status(500).json({ error: 'Webhook processing failed' });
  }
}

async function getStatus(req, res) {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const plan = effectivePlan(user);
    const limits = limitsForUser(user);
    const [contacts, deals] = await Promise.all([
      Contact.count({ where: { userId: user.id } }),
      Deal.count({ where: { userId: user.id } }),
    ]);

    return res.json({
      plan,
      isPaid: isPaidPlan(plan),
      subscriptionStatus: user.subscriptionStatus,
      currentPeriodEnd: user.currentPeriodEnd,
      limitsEnabled: limitEnforcementEnabled(),
      limits: {
        contacts: Number.isFinite(limits.maxContacts) ? limits.maxContacts : null,
        deals: Number.isFinite(limits.maxDeals) ? limits.maxDeals : null,
      },
      usage: { contacts, deals },
    });
  } catch {
    return res.status(500).json({ error: 'Failed to read billing status' });
  }
}

module.exports = {
  handleWebhook,
  getStatus,
  verifyWebhookSignature,
  resolvePlan,
  applyEvent,
};
