import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!

export async function GET() {
  try {
    const cookieStore = cookies()
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        },
      },
    })

    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check user_roles table
    const { data: role, error: roleError } = await supabase
      .from('user_roles')
      .select('plan, pro_plan_type, pro_since')
      .eq('user_id', user.id)
      .single()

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

