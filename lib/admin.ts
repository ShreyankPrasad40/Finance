import { supabase } from './supabase'

export async function isAdmin(userId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .single()

    if (error || !data) return false
    return data.role === 'admin' || data.role === 'moderator'
  } catch {
    return false
  }
}

export async function getUserRole(userId: string): Promise<'user' | 'admin' | 'moderator' | null> {
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .single()

    if (error || !data) return null
    return data.role as 'user' | 'admin' | 'moderator'
  } catch {
    return null
  }
}

export async function isProUser(userId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('plan')
      .eq('user_id', userId)
      .single()

    if (error || !data) {
      // If no record exists, check user metadata as fallback
      const { data: { user } } = await supabase.auth.getUser()
      return user?.user_metadata?.is_pro || false
    }
    return data.plan === 'pro'
  } catch {
    // Fallback to user metadata
    try {
      const { data: { user } } = await supabase.auth.getUser()
      return user?.user_metadata?.is_pro || false
    } catch {
      return false
    }
  }
}

export async function getUserPlan(userId: string): Promise<{
  plan: 'free' | 'pro'
  pro_plan_type?: 'monthly' | 'yearly' | null
  pro_since?: string | null
}> {
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('plan, pro_plan_type, pro_since')
      .eq('user_id', userId)
      .single()

    if (error || !data) {
      // Fallback to user metadata
      const { data: { user } } = await supabase.auth.getUser()
      return {
        plan: user?.user_metadata?.is_pro ? 'pro' : 'free',
        pro_plan_type: user?.user_metadata?.pro_plan || null,
        pro_since: user?.user_metadata?.pro_since || null,
      }
    }
    return {
      plan: (data.plan || 'free') as 'free' | 'pro',
      pro_plan_type: data.pro_plan_type || null,
      pro_since: data.pro_since || null,
    }
  } catch {
    // Fallback to user metadata
    try {
      const { data: { user } } = await supabase.auth.getUser()
      return {
        plan: user?.user_metadata?.is_pro ? 'pro' : 'free',
        pro_plan_type: user?.user_metadata?.pro_plan || null,
        pro_since: user?.user_metadata?.pro_since || null,
      }
    } catch {
      return {
        plan: 'free',
        pro_plan_type: null,
        pro_since: null,
      }
    }
  }
}

export async function logAuditEvent(
  userId: string | null,
  action: string,
  entityType: string,
  entityId?: string,
  details?: any
) {
  try {
    await supabase.rpc('log_audit_event', {
      p_user_id: userId,
      p_action: action,
      p_entity_type: entityType,
      p_entity_id: entityId || null,
      p_details: details || null,
    })
  } catch (error) {
    console.error('Failed to log audit event:', error)
  }
}

