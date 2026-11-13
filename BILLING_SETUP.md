# Billing setup

This adds plan entitlements to the API: every account has a plan, payments set
it, and creating contacts or deals can be capped per plan.

No Stripe SDK is installed. Signature verification uses `node:crypto`, so there
is nothing new to install and no lockfile change.

## What exists

| Piece | Where |
|---|---|
| `plan`, `subscriptionStatus`, `stripeCustomerId`, `stripeSubscriptionId`, `currentPeriodEnd` | `src/models/User.js` |
| Signature verification and event handling | `src/controllers/billingController.js` |
| `GET /api/billing/status` | `src/routes/billing.js` |
| `POST /api/billing/webhook` | `src/index.js`, above the JSON parser |
| Per-plan caps | `src/config/plans.js`, `src/middleware/plan.js` |

## Environment variables

| Name | Required | Purpose |
|---|---|---|
| `STRIPE_WEBHOOK_SECRET` | Yes, for billing | The `whsec_...` signing secret. Without it the webhook returns `503`, exactly like the API does for a missing `JWT_SECRET`. |
| `STRIPE_PRICE_STARTER` | Optional | Price id for Starter, used when a subscription event carries line items. |
| `STRIPE_PRICE_PRO` | Optional | Price id for Pro. |
| `ENABLE_PLAN_LIMITS` | Optional | Set to `true` to enforce caps. **Off by default** so merging cannot lock out existing accounts. |
| `PLAN_FREE_MAX_CONTACTS`, `PLAN_STARTER_MAX_CONTACTS`, … | Optional | Override any cap (`MAX_CONTACTS` / `MAX_DEALS` for `FREE`, `STARTER`, `PRO`). |

Default caps: Free 50 contacts / 25 deals, Starter 1000 / 500, Pro unlimited.

## Database columns

`sequelize.sync` only creates missing tables, so an existing database needs
these columns added by hand. `underscored: true` is enabled in
`src/config/database.js`, so the column names are snake_case:

```sql
CREATE TYPE "enum_users_plan" AS ENUM ('free', 'starter', 'pro');

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS plan "enum_users_plan" NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(255) NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS stripe_customer_id VARCHAR(255) UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMPTZ;
```

If `CREATE TYPE` reports that it already exists, skip that line and run only
the `ALTER TABLE`.

## Stripe dashboard

1. **Developers → Webhooks → Add endpoint.**
   URL: `https://<your-api-host>/api/billing/webhook`.
2. Subscribe to exactly these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_failed`
3. Copy the endpoint's signing secret into `STRIPE_WEBHOOK_SECRET`.

## How a payment is matched to an account

In order, `src/controllers/billingController.js` tries to identify the account:

1. `client_reference_id` — the user id. Best option.
2. `metadata.userId`.
3. The customer's email, matched against the `users` table.
4. A previously stored `stripeCustomerId`.

`metadata.plan` is not one of these. It only says which plan was bought, never
who bought it, so it can never stand in for an account identifier.

Then the plan comes from `metadata.plan`, then `STRIPE_PRICE_STARTER` /
`STRIPE_PRICE_PRO`, then the amount: **2900 → Starter, 7900 → Pro**. The amount
fallback is what lets your two existing payment links work unchanged.

To make the match reliable, add this to each Payment Link's URL:

```
?client_reference_id=<the signed-in user's id>
```

An account identifier is required. Without one, a customer whose checkout email
differs from their account email will pay and stay on the free plan — the
webhook logs `no matching user` in that case.

The upgrade buttons on the dashboard already append `client_reference_id`, so
anything started from there is always attributed.

## Testing locally

```bash
stripe listen --forward-to localhost:4000/api/billing/webhook
# use the whsec_ value it prints as STRIPE_WEBHOOK_SECRET
stripe trigger checkout.session.completed
```

The test suite covers the same paths without Stripe: `tests/billing.test.js`
signs its own events with `node:crypto`.

## Known limitations

- **The cap check is not transactional.** It counts, then the request inserts,
  in two separate queries. Two requests arriving at the same instant can both
  pass and leave an account a row or two over its cap. Closing that properly
  means running the count and the insert inside one transaction, which touches
  every create controller; it is left out while caps are off by default.
- **Entitlements lapse 24 hours after `currentPeriodEnd`** if no renewal webhook
  arrives, so a lost event cannot keep a cancelled account on a paid plan.
- **`checkout.session.completed` is ignored while `payment_status` is unpaid.**
  Asynchronous payment methods report the session before the money lands; the
  plan is granted by the `customer.subscription.*` events that follow.

## Deliberately not built

- Creating checkout sessions (your payment links already do this).
- The Stripe billing portal, so customers cannot self-serve cancellations yet.
- Proration, refunds, invoices and dunning emails.
- An admin UI for changing a plan by hand. Until one exists, change `plan` in
  the database directly.
