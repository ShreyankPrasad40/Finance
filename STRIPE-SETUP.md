# Stripe Payment Integration Setup Guide

This guide will help you set up Stripe payment processing for Pro Mode subscriptions.

## Prerequisites

1. A Stripe account (sign up at https://stripe.com)
2. Your Supabase project with the `subscriptions` table created (run the SQL from `supabase-admin-setup.sql`)

## Step 1: Install Dependencies

The Stripe package has been added to `package.json`. Install it by running:

```bash
npm install
```

## Step 2: Get Your Stripe API Keys

1. Go to your [Stripe Dashboard](https://dashboard.stripe.com)
2. Navigate to **Developers** → **API keys**
3. Copy your **Publishable key** and **Secret key**
   - For testing, use the test mode keys (they start with `pk_test_` and `sk_test_`)
   - For production, use the live mode keys (they start with `pk_live_` and `sk_live_`)

## Step 3: Configure Environment Variables

Add the following to your `.env.local` file:

```env
# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_your_secret_key_here
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional: If you want to use Stripe Price IDs instead of dynamic pricing
# STRIPE_PRICE_ID_MONTHLY=price_xxxxx
# STRIPE_PRICE_ID_YEARLY=price_xxxxx
```

**Important**: 
- Never commit your `.env.local` file to version control
- The `STRIPE_SECRET_KEY` should never be exposed to the client-side
- The `STRIPE_WEBHOOK_SECRET` is obtained after setting up webhooks (see Step 5)

## Step 4: Set Up Stripe Webhook Endpoint

### For Local Development (using Stripe CLI):

1. Install the [Stripe CLI](https://stripe.com/docs/stripe-cli)

2. Login to Stripe:
```bash
stripe login
```

3. Forward webhooks to your local server:
```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

4. Copy the webhook signing secret (it starts with `whsec_`) and add it to your `.env.local`:
```env
STRIPE_WEBHOOK_SECRET=whsec_xxxxx
```

### For Production:

1. Go to your [Stripe Dashboard](https://dashboard.stripe.com)
2. Navigate to **Developers** → **Webhooks**
3. Click **Add endpoint**
4. Enter your webhook URL: `https://yourdomain.com/api/stripe/webhook`
5. Select the following events to listen for:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
6. Copy the **Signing secret** (starts with `whsec_`) and add it to your production environment variables

## Step 5: Update Database Schema

Make sure you've run the SQL from `supabase-admin-setup.sql` which includes the `subscriptions` table. If you haven't, run this SQL in your Supabase SQL Editor:

```sql
-- Create subscriptions table for Stripe subscription tracking
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_subscription_id TEXT NOT NULL UNIQUE,
  stripe_customer_id TEXT NOT NULL,
  plan_type TEXT NOT NULL CHECK (plan_type IN ('monthly', 'yearly')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled', 'past_due', 'unpaid')),
  current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
  current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
  cancel_at_period_end BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Enable Row Level Security
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own subscriptions"
  ON subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all subscriptions"
  ON subscriptions FOR SELECT
  USING (is_admin(auth.uid()));

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_subscription_id ON subscriptions(stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
```

## Step 6: Configure Pricing

The default pricing is set in `app/api/stripe/checkout/route.ts`:
- Monthly: $29.00 (2900 cents)
- Yearly: $288.00 (28800 cents) - saves 20%

You can modify these values in the `PRICING` constant in the checkout route file.

Alternatively, if you've created Price objects in Stripe, you can use their Price IDs by setting:
- `STRIPE_PRICE_ID_MONTHLY`
- `STRIPE_PRICE_ID_YEARLY`

## Step 7: Test the Integration

1. Start your development server:
```bash
npm run dev
```

2. Make sure Stripe CLI is forwarding webhooks (if testing locally):
```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

3. Go to `/dashboard/pro` in your application
4. Click "Upgrade to Pro" for either Monthly or Yearly plan
5. You'll be redirected to Stripe Checkout
6. Use Stripe test card: `4242 4242 4242 4242`
   - Any future expiry date
   - Any 3-digit CVC
   - Any ZIP code
7. Complete the payment
8. You should be redirected to `/dashboard/pro/success`
9. Your account should be upgraded to Pro Mode

## Troubleshooting

### Webhook Not Working

- Make sure `STRIPE_WEBHOOK_SECRET` is set correctly
- For local development, ensure Stripe CLI is running and forwarding webhooks
- Check your server logs for webhook errors
- Verify the webhook endpoint URL is correct in Stripe Dashboard

### Payment Succeeds But User Not Upgraded

- Check that the webhook is being received (check Stripe Dashboard → Webhooks → Recent events)
- Verify the `subscriptions` table exists and has proper RLS policies
- Check server logs for errors in webhook processing
- Ensure `SUPABASE_SERVICE_ROLE_KEY` is set correctly

### "Failed to create checkout session" Error

- Verify `STRIPE_SECRET_KEY` is set correctly
- Check that the Stripe API key has the correct permissions
- Ensure `NEXT_PUBLIC_APP_URL` is set correctly

## Security Notes

1. **Never expose your Stripe Secret Key** - it should only be used server-side
2. **Always verify webhook signatures** - the webhook route does this automatically
3. **Use HTTPS in production** - Stripe requires HTTPS for webhooks
4. **Keep webhook secrets secure** - store them in environment variables, never in code

## Production Checklist

Before going live:

- [ ] Switch to Stripe live mode API keys
- [ ] Set up production webhook endpoint in Stripe Dashboard
- [ ] Update `NEXT_PUBLIC_APP_URL` to your production domain
- [ ] Test the full payment flow in production
- [ ] Set up monitoring for failed webhooks
- [ ] Configure email notifications in Stripe for failed payments
- [ ] Review Stripe's security best practices: https://stripe.com/docs/security

## Support

For Stripe-specific issues, refer to:
- [Stripe Documentation](https://stripe.com/docs)
- [Stripe API Reference](https://stripe.com/docs/api)
- [Stripe Support](https://support.stripe.com)

