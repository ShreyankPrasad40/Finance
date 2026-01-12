# How to Find Your User ID

There are several ways to find your User ID in the Finance Dashboard application:

## Method 1: Settings Page (Easiest)

1. Log in to your account
2. Navigate to **Settings** (click on Settings in the sidebar)
3. Go to the **Profile** tab
4. Your User ID will be displayed in the "User ID" field
5. Click the eye icon to show/hide the ID
6. Click the key icon to copy the ID to your clipboard

## Method 2: Browser Console

1. Log in to your account
2. Open your browser's Developer Tools (Press `F12` or `Ctrl+Shift+I` on Windows/Linux, or `Cmd+Option+I` on Mac)
3. Go to the **Console** tab
4. Type the following and press Enter:

```javascript
// Get current user ID
const { data: { user } } = await supabase.auth.getUser()
console.log('Your User ID:', user?.id)
```

Or simply:

```javascript
// If you're already logged in, check localStorage
const session = JSON.parse(localStorage.getItem('sb-' + window.location.hostname.split('.')[0] + '-auth-token') || '{}')
console.log('User ID:', session?.user?.id)
```

## Method 3: From Database (Supabase Dashboard)

1. Go to your Supabase Dashboard
2. Navigate to **Authentication** → **Users**
3. Find your user by email
4. Click on your user to view details
5. Your User ID (UUID) will be displayed

## Method 4: From Financial Records Table

1. Go to your Supabase Dashboard
2. Navigate to **Table Editor** → **financial_records**
3. Find any record you created
4. The `user_id` column contains your User ID

## Method 5: SQL Query in Supabase

Run this SQL query in the Supabase SQL Editor:

```sql
-- Find your user ID by email
SELECT id, email, created_at 
FROM auth.users 
WHERE email = 'your-email@example.com';
```

Replace `'your-email@example.com'` with your actual email address.

## Making Yourself an Admin

Once you have your User ID, you can make yourself an admin by running this SQL in the Supabase SQL Editor:

```sql
-- Replace 'YOUR_USER_ID_HERE' with your actual User ID
INSERT INTO user_roles (user_id, role)
VALUES ('YOUR_USER_ID_HERE', 'admin')
ON CONFLICT (user_id) 
DO UPDATE SET role = 'admin', updated_at = NOW();
```

### Example:

If your User ID is `123e4567-e89b-12d3-a456-426614174000`, the SQL would be:

```sql
INSERT INTO user_roles (user_id, role)
VALUES ('123e4567-e89b-12d3-a456-426614174000', 'admin')
ON CONFLICT (user_id) 
DO UPDATE SET role = 'admin', updated_at = NOW();
```

## Quick Check: Verify Your Admin Status

After making yourself an admin, you can verify it by:

1. **In the app**: The "Admin Panel" link should appear in your sidebar
2. **In the database**: Run this query:

```sql
SELECT * FROM user_roles WHERE user_id = 'YOUR_USER_ID_HERE';
```

You should see a row with `role = 'admin'`.

## Troubleshooting

- **Can't see User ID in Settings?** Make sure you're logged in and refresh the page
- **User ID not working?** Make sure you copied the entire UUID (it should be 36 characters long including hyphens)
- **Admin panel not showing?** After making yourself admin, log out and log back in, or refresh the page

