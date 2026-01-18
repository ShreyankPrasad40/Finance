# Troubleshooting Stripe API Key Error

If you're seeing the error: **"You did not provide an API key"**, follow these steps:

## Step 1: Verify `.env.local` File Exists and Has Correct Content

1. Make sure `.env.local` file exists in the root directory (same folder as `package.json`)

2. Open `.env.local` and verify it contains:

```env
STRIPE_SECRET_KEY=sk_test_YOUR_STRIPE_SECRET_KEY_HERE
```

**Important checks:**
- ✅ No spaces around the `=` sign
- ✅ No quotes around the key value
- ✅ The key starts with `sk_test_`
- ✅ No extra characters or line breaks

## Step 2: Restart Your Development Server

**This is critical!** Next.js only reads `.env.local` when the server starts.

1. Stop your current server (press `Ctrl+C` in the terminal)
2. Start it again:
   ```bash
   npm run dev
   ```

## Step 3: Verify Environment Variable is Loaded

After restarting, check your server console. You should NOT see:
```
STRIPE_SECRET_KEY is not set in environment variables
```

If you see this message, the key is still not being read.

## Step 4: Common Issues and Fixes

### Issue: File is named incorrectly
- ❌ `.env` (wrong)
- ❌ `env.local` (wrong)
- ❌ `.env.local.txt` (wrong)
- ✅ `.env.local` (correct)

### Issue: File is in wrong location
- The `.env.local` file must be in the **root directory** of your project
- Same folder as `package.json`, `next.config.js`, etc.

### Issue: File encoding problems
- Make sure the file is saved as plain text (UTF-8)
- Don't use Word or Rich Text editors
- Use a code editor like VS Code, Notepad++, or Sublime Text

### Issue: Typo in variable name
- Must be exactly: `STRIPE_SECRET_KEY` (all caps, underscores)
- Not: `STRIPE_SECRET`, `stripe_secret_key`, `STRIPE_SECRET_KEY_`, etc.

### Issue: Multiple `.env` files conflicting
- Check if you have both `.env` and `.env.local`
- `.env.local` takes precedence, but having both can cause confusion
- Consider removing `.env` if you're using `.env.local`

## Step 5: Test the Fix

1. Restart your server
2. Go to `/dashboard/pro`
3. Click "Upgrade to Pro"
4. You should be redirected to Stripe Checkout (not see an error)

## Still Not Working?

### Option 1: Check Server Console Logs
Look at your terminal where `npm run dev` is running. Check for:
- Any error messages about environment variables
- Any warnings about missing keys

### Option 2: Add Temporary Debug Logging

Add this temporarily to `app/api/stripe/checkout/route.ts` (remove after testing):

```typescript
export async function POST(request: Request) {
  console.log('STRIPE_SECRET_KEY exists:', !!process.env.STRIPE_SECRET_KEY)
  console.log('STRIPE_SECRET_KEY length:', process.env.STRIPE_SECRET_KEY?.length)
  // ... rest of code
}
```

If it logs `false` or `undefined`, the key is not being loaded.

### Option 3: Verify File Format

Your `.env.local` should look exactly like this (no extra spaces, no quotes):

```env
STRIPE_SECRET_KEY=sk_test_YOUR_STRIPE_SECRET_KEY_HERE
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Quick Checklist

- [ ] `.env.local` file exists in root directory
- [ ] File contains `STRIPE_SECRET_KEY=sk_test_...`
- [ ] No spaces around `=`
- [ ] No quotes around the key
- [ ] Server was restarted after adding/editing the file
- [ ] No error messages in server console about missing key

## Need More Help?

If none of these steps work:
1. Double-check you copied the entire key correctly
2. Try creating a fresh `.env.local` file
3. Make sure you're editing the file in the correct project directory
4. Check that your terminal/editor has permission to read the file

