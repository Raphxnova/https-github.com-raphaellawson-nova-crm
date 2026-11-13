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

// Stripe normally renews before the stored period ends. If a renewal webhook is
// late or lost, this window keeps a paying customer working instead of cutting
// them off the moment the clock ticks over.
const PERIOD_GRACE_MS = 24 * 60 * 60 * 1000;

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
// only counts while its subscription is live and its period has not run out, so
// a lost renewal webhook cannot keep a cancelled account on a paid plan.
function effectivePlan(user) {
  if (!user) return 'free';
  if (user.role === 'admin') return 'pro';
  if (!PAID_PLANS.includes(user.plan)) return 'free';
  if (!ACTIVE_STATUSES.includes(user.subscriptionStatus)) return 'free';

  if (user.currentPeriodEnd) {
    const end = new Date(user.currentPeriodEnd).getTime();
    if (Number.isFinite(end) && Date.now() > end + PERIOD_GRACE_MS) return 'free';
  }

  return user.plan;
}

// Admins bypass caps entirely, so a finite pro override can never lock one out.
function limitsForUser(user) {
  if (user && user.role === 'admin') {
    return { maxContacts: Infinity, maxDeals: Infinity };
  }
  return limitsFor(effectivePlan(user));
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
  PERIOD_GRACE_MS,
  limitsFor,
  limitsForUser,
  effectivePlan,
  isPaidPlan,
  limitEnforcementEnabled,
};
