import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// This uses the service role key which has admin access
// Make sure to add SUPABASE_SERVICE_ROLE_KEY to your .env.local (server-side only, never expose to client)
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

export async function GET(request: Request) {
  try {
    // Check if service role key is available
    if (!supabaseServiceKey || !supabaseUrl) {
      console.error('Missing Supabase service role key or URL')
      return NextResponse.json(
        { error: 'Server configuration error. Please add SUPABASE_SERVICE_ROLE_KEY to your environment variables.' },
        { status: 500 }
      )
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
    
    // Fetch all users from auth (with pagination)
    let allUsers: any[] = []
    let page = 1
    const perPage = 1000 // Supabase default is 50, we'll fetch more
    
    while (true) {
      const { data: authUsers, error: authError } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      })

      if (authError) {
        console.error('Error fetching users:', authError)
        return NextResponse.json({ error: 'Failed to fetch users', details: authError.message }, { status: 500 })
      }

      if (!authUsers || !authUsers.users || authUsers.users.length === 0) {
        break
      }

      allUsers = [...allUsers, ...authUsers.users]
      
      // If we got fewer users than perPage, we've reached the end
      if (authUsers.users.length < perPage) {
        break
      }
      
      page++
    }

    console.log('Fetched', allUsers.length, 'users from auth')

    // Fetch user roles
    let { data: roles, error: rolesError } = await supabaseAdmin
      .from('user_roles')
      .select('*')

    if (rolesError) {
      console.error('Error fetching user roles:', rolesError)
      roles = []
    } else {
      console.log('Fetched', roles?.length || 0, 'user roles')
    }

    // Get user IDs that have roles
    const userIdsWithRoles = new Set(roles?.map(r => r.user_id) || [])

    // Create user_roles entries for users who don't have one
    const usersWithoutRoles = allUsers.filter(u => !userIdsWithRoles.has(u.id))
    if (usersWithoutRoles.length > 0) {
      console.log('Creating user_roles entries for', usersWithoutRoles.length, 'users without roles')
      
      // Insert one by one to handle conflicts gracefully
      for (const user of usersWithoutRoles) {
        const { error: insertError } = await supabaseAdmin
          .from('user_roles')
          .insert({
            user_id: user.id,
            role: 'user',
            plan: 'free',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .select()
          .single()

        if (insertError && insertError.code !== '23505') { // 23505 is unique violation (already exists)
          console.error(`Error creating user_roles for user ${user.id}:`, insertError)
        }
      }
      
      // Re-fetch all roles after insertion
      const { data: updatedRoles, error: refetchError } = await supabaseAdmin
        .from('user_roles')
        .select('*')
      
      if (!refetchError && updatedRoles) {
        // Update roles reference
        roles = updatedRoles
        console.log('Re-fetched roles, total:', updatedRoles.length)
      }
    }

    // Combine auth users with roles
    const usersWithRoles = allUsers.map((authUser) => {
      const role = roles?.find((r) => r.user_id === authUser.id)
      return {
        id: authUser.id,
        email: authUser.email || 'No email',
        name: authUser.user_metadata?.full_name || 
              authUser.user_metadata?.name || 
              `${authUser.user_metadata?.first_name || ''} ${authUser.user_metadata?.last_name || ''}`.trim() ||
              authUser.email?.split('@')[0] || 
              'User',
        role: role?.role || 'user',
        plan: role?.plan || 'free',
        pro_plan_type: role?.pro_plan_type || null,
        pro_since: role?.pro_since || null,
        roleId: role?.id,
        created_at: authUser.created_at,
        last_sign_in_at: authUser.last_sign_in_at,
      }
    })

    console.log('Returning', usersWithRoles.length, 'users with roles')
    return NextResponse.json({ users: usersWithRoles, roles: roles || [] })
  } catch (error) {
    console.error('Error in users API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
