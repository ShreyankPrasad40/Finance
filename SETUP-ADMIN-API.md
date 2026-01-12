# Setting Up Admin API for User Management

To display user emails and names in the admin panel, you need to set up the Supabase Service Role Key.

## Step 1: Get Your Service Role Key

1. Go to your Supabase Dashboard
2. Navigate to **Settings** → **API**
3. Find the **Service Role Key** (not the anon key)
4. Copy this key - it starts with `eyJ...`

⚠️ **IMPORTANT**: Never expose the Service Role Key to the client-side. It has full admin access to your database.

## Step 2: Add to Environment Variables

Add the service role key to your `.env.local` file:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

**Note**: Do NOT add `NEXT_PUBLIC_` prefix to `SUPABASE_SERVICE_ROLE_KEY` - it should remain server-side only.

## Step 3: Restart Your Development Server

After adding the environment variable, restart your Next.js development server:

```bash
npm run dev
```

## Step 4: Verify It Works

1. Go to Admin Panel → User Management
2. You should now see actual user emails and names instead of "Unknown"

## Alternative: Database Function Approach

If you prefer not to use the service role key, you can create a database function that returns user information:

```sql
-- Create a function to get user info
CREATE OR REPLACE FUNCTION get_user_info(user_uuid UUID)
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  name TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    u.id as user_id,
    u.email,
    COALESCE(
      u.raw_user_meta_data->>'full_name',
      u.raw_user_meta_data->>'name',
      split_part(u.email, '@', 1)
    ) as name
  FROM auth.users u
  WHERE u.id = user_uuid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

Then call it from your admin panel code. However, the API route approach is simpler and more secure.

