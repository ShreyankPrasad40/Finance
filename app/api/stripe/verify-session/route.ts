import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

const stripeSecretKey = process.env.STRIPE_SECRET_KEY
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey, {
  apiVersion: '2024-11-20.acacia',
}) : null

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
})

export async function POST(request: Request) {
  try {
    const { sessionId, userId } = await request.json()

    if (!sessionId || !userId) {
      return NextResponse.json(
        { error: 'Missing sessionId or userId' },
        { status: 400 }
      )
    }

    if (!stripe) {
      return NextResponse.json(
        { error: 'Stripe not configured' },
        { status: 500 }
      )
    }

    if (!supabaseServiceKey) {
      console.error('SUPABASE_SERVICE_ROLE_KEY is missing')
      return NextResponse.json(
        { 
          success: false,
          isPro: false,
          error: 'Server configuration error',
          details: 'SUPABASE_SERVICE_ROLE_KEY is not set. Please add it to your .env.local file and restart the server.',
          troubleshooting: 'See FIX-PAYMENT-VERIFICATION.md for instructions'
        },
        { status: 500 }
      )
    }

    if (!supabaseUrl) {
      console.error('NEXT_PUBLIC_SUPABASE_URL is missing')
      return NextResponse.json(
        {
          success: false,
          isPro: false,
          error: 'Server configuration error',
          details: 'NEXT_PUBLIC_SUPABASE_URL is not set. Please check your environment variables.',
        },
        { status: 500 }
      )
    }

    // Retrieve the checkout session from Stripe
    let session: Stripe.Checkout.Session
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId)
    } catch (stripeError: any) {
      console.error('Error retrieving Stripe session:', stripeError)
      return NextResponse.json({
        success: false,
        isPro: false,
        error: 'Failed to retrieve payment session',
        details: stripeError.message || 'The payment session could not be found or retrieved from Stripe.',
      }, { status: 500 })
    }

    console.log('Verifying session:', {
      sessionId,
      userId,
      paymentStatus: session.payment_status,
      status: session.status,
      metadata: session.metadata,
    })

    // Check if payment was successful
    if (session.payment_status === 'paid' && session.status === 'complete') {
      const planType = session.metadata?.planType as 'monthly' | 'yearly'
      const sessionUserId = session.metadata?.userId

      // Verify that the userId in session matches the one in the request
      if (sessionUserId && sessionUserId !== userId) {
        console.error('UserId mismatch:', { sessionUserId, requestUserId: userId })
        return NextResponse.json({
          success: false,
          isPro: false,
          error: 'User ID mismatch',
          details: 'The payment session does not match the current user.',
        }, { status: 403 })
      }

      // Check if user is already Pro (webhook might have processed)
      const { data: existingRole, error: roleCheckError } = await supabaseAdmin
        .from('user_roles')
        .select('plan, pro_plan_type')
        .eq('user_id', userId)
        .maybeSingle()

      if (roleCheckError && roleCheckError.code !== 'PGRST116') {
        console.error('Error checking existing role:', roleCheckError)
        // If it's a connection/auth error, return specific error
        if (roleCheckError.message?.includes('JWT') || roleCheckError.message?.includes('Invalid API key')) {
          return NextResponse.json({
            success: false,
            isPro: false,
            error: 'Database authentication error',
            details: 'The service role key is invalid or expired. Please check your SUPABASE_SERVICE_ROLE_KEY.',
          }, { status: 500 })
        }
      }

      if (existingRole?.plan === 'pro') {
        return NextResponse.json({
          success: true,
          isPro: true,
          message: 'Payment verified and account upgraded to Pro',
        })
      }

      // If not Pro yet, upgrade them manually (webhook might not have processed)
      if (!planType) {
        console.error('Missing planType in session metadata:', session.metadata)
        return NextResponse.json({
          success: false,
          isPro: false,
          error: 'Missing plan type',
          details: 'The payment session is missing plan type information. Please contact support.',
        }, { status: 400 })
      }

      const updateData = {
        plan: 'pro' as const,
        pro_plan_type: planType,
        pro_since: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      const { data: existing, error: existingError } = await supabaseAdmin
        .from('user_roles')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle()

      if (existingError) {
        console.error('Error checking existing role:', existingError)
      }

      let updateError = null
      if (existing) {
        const { error } = await supabaseAdmin
          .from('user_roles')
          .update(updateData)
          .eq('id', existing.id)
        updateError = error
        if (error) {
          console.error('Error updating user role:', error)
        }
      } else {
        const { error } = await supabaseAdmin.from('user_roles').insert({
          user_id: userId,
          role: 'user',
          ...updateData,
        })
        updateError = error
        if (error) {
          console.error('Error inserting user role:', error)
        }
      }

      if (updateError) {
        return NextResponse.json({
          success: false,
          isPro: false,
          error: 'Failed to upgrade account',
          details: updateError.message,
        }, { status: 500 })
      }

      // Verify the update worked
      const { data: verifyRole, error: verifyError } = await supabaseAdmin
        .from('user_roles')
        .select('plan, pro_plan_type')
        .eq('user_id', userId)
        .maybeSingle()

      if (verifyError) {
        console.error('Verification failed after update:', verifyError)
        return NextResponse.json({
          success: false,
          isPro: false,
          error: 'Account upgrade verification failed',
          details: verifyError.message,
        }, { status: 500 })
      }

      if (!verifyRole || verifyRole.plan !== 'pro') {
        console.error('Verification failed: user role not found or not Pro')
        return NextResponse.json({
          success: false,
          isPro: false,
          error: 'Account upgrade verification failed',
          details: 'User role not found or not upgraded to Pro',
        }, { status: 500 })
      }

      // Store subscription info if available
      if (session.subscription) {
        try {
          const { error: subError } = await supabaseAdmin.from('subscriptions').upsert({
            user_id: userId,
            stripe_subscription_id: session.subscription as string,
            stripe_customer_id: session.customer as string,
            plan_type: planType,
            status: 'active',
            current_period_start: new Date().toISOString(),
            current_period_end: planType === 'monthly' 
              ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
              : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
          }, {
            onConflict: 'user_id',
          })
          
          if (subError) {
            console.error('Error storing subscription:', subError)
            // Don't fail the whole request if subscription storage fails
            // The user is already upgraded to Pro
          }
        } catch (subErr) {
          console.error('Exception storing subscription:', subErr)
          // Don't fail the whole request if subscription storage fails
        }
      }

      return NextResponse.json({
        success: true,
        isPro: true,
        message: 'Payment verified and account upgraded to Pro',
        plan: verifyRole.plan,
        planType: verifyRole.pro_plan_type,
      })
    } else {
      console.log('Payment not completed:', {
        paymentStatus: session.payment_status,
        sessionStatus: session.status,
        sessionId,
      })
      return NextResponse.json({
        success: false,
        isPro: false,
        message: 'Payment not completed yet',
        paymentStatus: session.payment_status,
        sessionStatus: session.status,
        details: `Payment status: ${session.payment_status}, Session status: ${session.status}`,
      })
    }
  } catch (error: any) {
    console.error('Error verifying session:', {
      error: error.message,
      stack: error.stack,
      name: error.name,
      type: error.type,
      code: error.code,
    })
    
    // Provide more specific error messages based on error type
    let errorMessage = 'Failed to verify session'
    let errorDetails = error.message || 'An unexpected error occurred'
    
    if (error.type === 'StripeInvalidRequestError') {
      errorMessage = 'Invalid payment session'
      errorDetails = 'The payment session ID is invalid or expired.'
    } else if (error.type === 'StripeAPIError') {
      errorMessage = 'Stripe API error'
      errorDetails = 'There was an error communicating with Stripe. Please try again.'
    } else if (error.message?.includes('Supabase')) {
      errorMessage = 'Database error'
      errorDetails = 'There was an error accessing the database. Please check your configuration.'
    }
    
    return NextResponse.json({
      success: false,
      isPro: false,
      error: errorMessage,
      details: errorDetails,
      troubleshooting: process.env.NODE_ENV === 'development' 
        ? `Full error: ${error.message}` 
        : undefined,
    }, { status: 500 })
  }
}

