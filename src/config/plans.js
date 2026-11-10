// Plan definitions and entitlement rules.
//
// Every account starts on `free`. A paid plan only grants its limits while the
// Stripe subscription is live, so a cancelled or lapsed subscription falls back
// to free limits without needing another webhook to arrive.

const PLANS = {
  free: {
    name: 'Free',
    maxContacts: 50,
    maxDeals: 25,
  },
  starter: {
    name: 'Starter',
    maxContacts: 1000,
    maxDeals: 500,
  },
  pro: {
    name: 'Pro',
    maxContacts: Infinity,
    maxDeals: Infinity,
  },
};

const PAID_PLANS = ['starter', 'pro'];
const ACTIVE_STATUSES = ['active', 'trialing'];

// Amounts are in the smallest currency unit and match the two live payment
// links: Starter at EUR 29, Pro at EUR 79. Override with metadata.plan on the
// Stripe object if the prices ever change.
const AMOUNT_PLAN_MAP = {
  2900: 'starter',
  7900: 'pro',
};

function readLimit(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return fallback;
  return value;
}

function limitsFor(plan) {
  const base = PLANS[plan] || PLANS.free;
  const key = String(plan).toUpperCase();
  return {
    maxContacts: readLimit(`PLAN_${key}_MAX_CONTACTS`, base.maxContacts),
    maxDeals: readLimit(`PLAN_${key}_MAX_DEALS`, base.maxDeals),
  };
}

// The plan actually in force right now. Admins are never limited; a paid plan
// only counts while its subscription is active or trialing.
function effectivePlan(user) {
  if (!user) return 'free';
  if (user.role === 'admin') return 'pro';
  if (PAID_PLANS.includes(user.plan) && ACTIVE_STATUSES.includes(user.subscriptionStatus)) {
    return user.plan;
  }
  return 'free';
}

function isPaidPlan(plan) {
  return PAID_PLANS.includes(plan);
}

function limitEnforcementEnabled() {
  return process.env.ENABLE_PLAN_LIMITS === 'true';
}

module.exports = {
  PLANS,
  PAID_PLANS,
  ACTIVE_STATUSES,
  AMOUNT_PLAN_MAP,
  limitsFor,
  effectivePlan,
  isPaidPlan,
  limitEnforcementEnabled,
};
