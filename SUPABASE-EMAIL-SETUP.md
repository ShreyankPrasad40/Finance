# Supabase Email Configuration for Password Reset

If password reset emails are not being sent, you need to configure Supabase email settings.

## Step 1: Configure Redirect URLs in Supabase

1. Go to your [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Navigate to **Authentication** → **URL Configuration**
4. Add your redirect URLs to the **Redirect URLs** list:
   - For local development: `http://localhost:3000/reset-password`
   - For production: `https://yourdomain.com/reset-password`
5. Click **Save**

## Step 2: Configure Email Templates

1. In Supabase Dashboard, go to **Authentication** → **Email Templates**
2. Find the **Reset Password** template
3. Make sure it's enabled
4. The template should include a link like: `{{ .ConfirmationURL }}`

## Step 3: Configure Email Provider

### Option A: Use Supabase Default Email (Limited)

Supabase provides a default email service, but it has limitations:
- Emails may go to spam
- Limited to development/testing
- Not recommended for production

### Option B: Configure Custom SMTP (Recommended for Production)

1. In Supabase Dashboard, go to **Settings** → **Auth**
2. Scroll to **SMTP Settings**
3. Enable **Enable Custom SMTP**
4. Configure your SMTP provider (Gmail, SendGrid, Mailgun, etc.):

**Example for Gmail:**
```
SMTP Host: smtp.gmail.com
SMTP Port: 587
SMTP User: your-email@gmail.com
SMTP Password: your-app-password (not your regular password)
Sender Email: your-email@gmail.com
Sender Name: Your App Name
```

**Example for SendGrid:**
```
SMTP Host: smtp.sendgrid.net
SMTP Port: 587
SMTP User: apikey
SMTP Password: your-sendgrid-api-key
Sender Email: noreply@yourdomain.com
Sender Name: Your App Name
```

5. Click **Save**

## Step 4: Test Email Configuration

1. Go to **Authentication** → **Email Templates**
2. Click **Send Test Email** on the Reset Password template
3. Check if you receive the test email

## Step 5: Check Email Settings

1. In Supabase Dashboard, go to **Settings** → **Auth**
2. Under **Email Auth**, make sure:
   - ✅ **Enable Email Signup** is enabled
   - ✅ **Enable Email Confirmations** is enabled (optional, but recommended)
   - ✅ **Enable Password Reset** is enabled

## Troubleshooting

### Emails not being sent:

1. **Check Supabase Logs:**
   - Go to **Logs** → **Auth Logs** in Supabase Dashboard
   - Look for any errors related to email sending

2. **Check Spam Folder:**
   - Password reset emails might be in spam/junk folder

3. **Verify Email Address:**
   - Make sure the email address is registered in your Supabase auth.users table

4. **Check Rate Limits:**
   - Supabase has rate limits on email sending
   - Wait a few minutes between requests

5. **Verify Redirect URL:**
   - Make sure the redirect URL is added to Supabase's allowed redirect URLs
   - The URL must match exactly (including http/https and port)

### For Local Development:

If you're testing locally and emails aren't being sent:

1. Check Supabase Dashboard → **Authentication** → **Users**
2. Look for the user and check if they have a confirmed email
3. Try using Supabase's built-in email testing (if available)
4. Consider using a service like Mailtrap for local email testing

## Environment Variables

Make sure your `.env.local` has:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## Additional Notes

- Password reset emails are sent asynchronously
- It may take a few seconds to a few minutes for the email to arrive
- Check your email provider's spam filters
- For production, always use a custom SMTP provider for better deliverability
