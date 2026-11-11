const { User, Contact, Deal } = require('../models');
const { limitsFor, effectivePlan, limitEnforcementEnabled } = require('../config/plans');

const RESOURCES = {
  contacts: { model: Contact, limitKey: 'maxContacts' },
  deals: { model: Deal, limitKey: 'maxDeals' },
};

// Blocks creating more of a resource than the account's plan allows.
// Enforcement is off unless ENABLE_PLAN_LIMITS=true, so merging this never
// silently locks out existing accounts.
function enforcePlanLimit(resource) {
  const config = RESOURCES[resource];

  return async (req, res, next) => {
    if (!config || !limitEnforcementEnabled()) return next();

    try {
      const user = await User.findByPk(req.user.id);
      if (!user) return res.status(401).json({ error: 'Invalid token' });

      const limits = limitsFor(effectivePlan(user));
      const max = limits[config.limitKey];
      if (!Number.isFinite(max)) return next();

      const used = await config.model.count({ where: { userId: user.id } });
      if (used >= max) {
        return res.status(402).json({
          error: `Your plan allows ${max} ${resource}. Upgrade to add more.`,
          code: 'plan_limit_reached',
          resource,
          limit: max,
        });
      }

      return next();
    } catch (error) {
      // Fail closed: if the entitlement lookup fails, do not grant an unverified write.
      console.error('Plan limit check failed:', error.message);
      return res.status(503).json({
        error: 'Plan limits could not be verified. Please retry shortly.',
        code: 'plan_check_unavailable',
      });
    }
  };
}

module.exports = { enforcePlanLimit };
