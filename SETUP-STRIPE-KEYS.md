# Setting Up Stripe API Keys

Your Stripe API keys have been provided. Follow these steps to configure them:

## Step 1: Create `.env.local` File

Create a file named `.env.local` in the root directory of your project (same level as `package.json`).

## Step 2: Add Your Stripe Keys

Copy and paste the following into your `.env.local` file, replacing the placeholder values with your actual keys:

```env
# Supabase Configuration (add your existing Supabase keys here)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url_here
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

# Stripe Configuration - YOUR KEYS ARE HERE
STRIPE_SECRET_KEY=sk_test_YOUR_STRIPE_SECRET_KEY_HERE
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_STRIPE_PUBLISHABLE_KEY_HERE

# App Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Stripe Webhook Secret (see Step 3 below)
STRIPE_WEBHOOK_SECRET=your_webhook_secret_here
```

## Step 3: Set Up Stripe Webhook (Required for Payment Processing)

### For Local Development:

1. Install Stripe CLI (if not already installed):
   - Download from: https://stripe.com/docs/stripe-cli
   - Or install via package manager:
     - Windows: `scoop install stripe`
     - macOS: `brew install stripe/stripe-cli/stripe`
     - Linux: See Stripe docs

2. Login to Stripe:
   ```bash
   stripe login
   ```

3. Forward webhooks to your local server:
   ```bash
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```

4. Copy the webhook signing secret (it starts with `whsec_`) that appears in the terminal

5. Add it to your `.env.local` file:
   ```env
   STRIPE_WEBHOOK_SECRET=whsec_xxxxx
   ```

### For Production:

1. Go to your [Stripe Dashboard](https://dashboard.stripe.com)
2. Navigate to **Developers** → **Webhooks**
3. Click **Add endpoint**
4. Enter your webhook URL: `https://yourdomain.com/api/stripe/webhook`
5. Select these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
6. Copy the **Signing secret** and add it to your production environment variables

## Step 4: Restart Your Development Server

After adding the keys to `.env.local`, restart your Next.js development server:

```bash
npm run dev
```

## Step 5: Test the Payment Flow

1. Navigate to `/dashboard/pro` in your application
2. Click "Upgrade to Pro" for either Monthly or Yearly plan
3. You'll be redirected to Stripe Checkout
4. Use Stripe test card: `4242 4242 4242 4242`
   - Any future expiry date (e.g., 12/25)
   - Any 3-digit CVC (e.g., 123)
   - Any ZIP code (e.g., 12345)
5. Complete the payment
6. You should be redirected to `/dashboard/pro/success`
7. Your account should be upgraded to Pro Mode

## Important Security Notes

⚠️ **NEVER commit `.env.local` to version control** - it's already in `.gitignore`

⚠️ **Keep your Stripe Secret Key secure** - it has full access to your Stripe account

⚠️ **Use test keys for development** - Your keys start with `sk_test_` and `pk_test_`, which are perfect for testing

⚠️ **Switch to live keys for production** - When ready, get live keys from Stripe Dashboard and update your production environment variables

## Troubleshooting

### "Failed to create checkout session" Error
- Verify `STRIPE_SECRET_KEY` is set correctly in `.env.local`
- Make sure you restarted the server after adding the keys
- Check server console for detailed error messages

### Payment succeeds but user not upgraded
- Ensure Stripe webhook is set up and running
- Check that `STRIPE_WEBHOOK_SECRET` is correct
- Verify `SUPABASE_SERVICE_ROLE_KEY` is set (required for webhook to update database)
- Check server logs for webhook processing errors

### Webhook not receiving events
- For local: Make sure `stripe listen` command is running
- Verify webhook URL is correct
- Check that webhook secret matches in `.env.local`

## Next Steps

Once your keys are configured:
1. ✅ Test the payment flow with test cards
2. ✅ Verify Pro features are enabled after payment
3. ✅ Set up production webhook endpoint
4. ✅ Switch to live Stripe keys when ready for production

Your Stripe integration is now ready to use! 🎉

