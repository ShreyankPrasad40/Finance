import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

export async function GET() {
  try {
    // Use auth helpers to get the user session
    const supabase = createRouteHandlerClient({ cookies })

    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Use service role key to query user_roles table
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })

    // Check user_roles table
    const { data: role, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('plan, pro_plan_type, pro_since')
      .eq('user_id', user.id)
      .maybeSingle()

    const isPro = role?.plan === 'pro'

    return NextResponse.json({
      isPro,
      plan: role?.plan || 'free',
      proPlanType: role?.pro_plan_type || null,
      proSince: role?.pro_since || null,
    })
  } catch (error: any) {
    console.error('Error checking Pro status:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

