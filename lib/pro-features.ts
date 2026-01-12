import { supabase } from './supabase'


export const FREE_PLAN_LIMITS = {
  MAX_RECORDS: 50,
  MAX_EXPORTS_PER_MONTH: 3,
  MAX_CUSTOMERS: 10,
}


export async function checkProStatus(userId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('plan')
      .eq('user_id', userId)
      .single()

    if (error || !data) {
    
      const { data: { user } } = await supabase.auth.getUser()
      return user?.user_metadata?.is_pro || false
    }
    return data.plan === 'pro'
  } catch {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      return user?.user_metadata?.is_pro || false
    } catch {
      return false
    }
  }
}

// Check if user can add more records (Free plan has limit)
export async function canAddRecord(userId: string): Promise<{ allowed: boolean; reason?: string }> {
  const isPro = await checkProStatus(userId)
  
  if (isPro) {
    return { allowed: true }
  }

  // Check current record count for free users
  const { count } = await supabase
    .from('financial_records')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)

  if ((count || 0) >= FREE_PLAN_LIMITS.MAX_RECORDS) {
    return {
      allowed: false,
      reason: `Free plan limit reached (${FREE_PLAN_LIMITS.MAX_RECORDS} records). Upgrade to Pro for unlimited records.`,
    }
  }

  return { allowed: true }
}

// Check if user can export (Free plan has monthly limit)
export async function canExport(userId: string): Promise<{ allowed: boolean; reason?: string }> {
  const isPro = await checkProStatus(userId)
  
  if (isPro) {
    return { allowed: true }
  }

  // Check exports this month (would need an exports table to track this properly)
  // For now, we'll allow exports but could add tracking later
  return { allowed: true }
}

// Check if user can add more customers (Free plan has limit)
export async function canAddCustomer(userId: string): Promise<{ allowed: boolean; reason?: string }> {
  const isPro = await checkProStatus(userId)
  
  if (isPro) {
    return { allowed: true }
  }

  const { count } = await supabase
    .from('customers')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)

  if ((count || 0) >= FREE_PLAN_LIMITS.MAX_CUSTOMERS) {
    return {
      allowed: false,
      reason: `Free plan limit reached (${FREE_PLAN_LIMITS.MAX_CUSTOMERS} customers). Upgrade to Pro for unlimited customers.`,
    }
  }

  return { allowed: true }
}

