-- Auto-create user_roles entry when a new user signs up
-- Run this SQL in your Supabase SQL Editor

-- Create a function that will be triggered when a new user is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert a new row into user_roles when a new user is created in auth.users
  INSERT INTO public.user_roles (user_id, role, plan, created_at, updated_at)
  VALUES (
    NEW.id,
    'user',  -- Default role
    'free',  -- Default plan
    NOW(),
    NOW()
  )
  ON CONFLICT (user_id) DO NOTHING;  -- Prevent duplicate entries
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create the trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Also create entries for existing users who don't have a user_roles entry
-- This will backfill any users that were created before the trigger was set up
INSERT INTO public.user_roles (user_id, role, plan, created_at, updated_at)
SELECT 
  id,
  'user',
  'free',
  created_at,
  NOW()
FROM auth.users
WHERE id NOT IN (SELECT user_id FROM public.user_roles)
ON CONFLICT (user_id) DO NOTHING;
