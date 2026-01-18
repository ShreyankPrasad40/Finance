# Fix: Payment Verification Issue

## Problem
Payment is successful but account upgrade shows "Payment received but activation is pending."

## Root Cause
The `SUPABASE_SERVICE_ROLE_KEY` is missing from your `.env.local` file. This key is required for the payment verification API to update your account to Pro status.

## Solution

### Step 1: Get Your Supabase Service Role Key

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Navigate to **Settings** → **API**
4. Find the **Service Role Key** (NOT the anon key)
5. Copy the key - it starts with `eyJ...`

⚠️ **IMPORTANT**: Never expose this key to the client-side. It has full admin access to your database.

### Step 2: Add to `.env.local`

Open your `.env.local` file and add:

```env
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

Your complete `.env.local` should look like:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=eyJ...your_service_role_key_here

# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_YOUR_STRIPE_SECRET_KEY_HERE
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_STRIPE_PUBLISHABLE_KEY_HERE
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Step 3: Restart Your Server

**CRITICAL**: You must restart your development server for the changes to take effect:

1. Stop your server (Ctrl+C)
2. Start it again: `npm run dev`

### Step 4: Test Again

1. Go to `/dashboard/pro`
2. Click "Upgrade to Pro"
3. Complete payment
4. You should now see "Welcome to Pro Mode!" instead of the pending message

## Why This Happens

The payment verification API (`/api/stripe/verify-session`) needs admin access to:
- Update the `user_roles` table to set `plan = 'pro'`
- Store subscription information in the `subscriptions` table

Without the Service Role Key, the API cannot update your database, so your account stays on the free plan even though payment was successful.

## Verification

After adding the key and restarting, check your server console. You should NOT see:
```
SUPABASE_SERVICE_ROLE_KEY is not set - verify-session API will not work
```

If you still see this message, make sure:
- The key is in `.env.local` (not `.env`)
- No spaces around the `=` sign
- The server was restarted after adding the key

## Still Having Issues?

1. Check server console logs for specific error messages
2. Verify the Service Role Key is correct (starts with `eyJ`)
3. Make sure your Supabase project has the `user_roles` table created (run `supabase-admin-setup.sql`)
4. Check that RLS policies allow the service role to update `user_roles`

