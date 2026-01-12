import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

// Validate Stripe secret key
const stripeSecretKey = process.env.STRIPE_SECRET_KEY
if (!stripeSecretKey) {
  console.error('STRIPE_SECRET_KEY is not set in environment variables')
}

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

// Disable body parsing for webhook route - Next.js will handle raw body
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const body = await request.text()
  const signature = request.headers.get('stripe-signature')

  if (!signature) {
    return NextResponse.json({ error: 'No signature' }, { status: 400 })
  }

  if (!stripe) {
    console.error('Stripe is not initialized. STRIPE_SECRET_KEY is missing.')
    return NextResponse.json({ error: 'Stripe not configured' }, { status: 500 })
  }

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message)
    return NextResponse.json({ error: `Webhook Error: ${err.message}` }, { status: 400 })
  }

  try {
    // Handle the event
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        const userId = session.metadata?.userId
        const planType = session.metadata?.planType as 'monthly' | 'yearly'

        console.log('Processing checkout.session.completed:', {
          sessionId: session.id,
          userId,
          planType,
          paymentStatus: session.payment_status,
          status: session.status,
        })

        if (!userId) {
          console.error('Missing userId in session metadata:', session.metadata)
          return NextResponse.json({ error: 'Missing userId in metadata' }, { status: 400 })
        }

        if (!planType) {
          console.error('Missing planType in session metadata:', session.metadata)
          return NextResponse.json({ error: 'Missing planType in metadata' }, { status: 400 })
        }

        // Update user to Pro
        const { data: existing, error: existingError } = await supabaseAdmin
          .from('user_roles')
          .select('id')
          .eq('user_id', userId)
          .maybeSingle()

        if (existingError) {
          console.error('Error checking existing user role:', existingError)
          return NextResponse.json({ error: 'Database error' }, { status: 500 })
        }

        const updateData = {
          plan: 'pro' as const,
          pro_plan_type: planType,
          pro_since: new Date().toISOString(),
          updated_at: new Date().toISOString(),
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
          } else {
            console.log('Successfully updated user role to Pro:', userId)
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
          } else {
            console.log('Successfully inserted user role as Pro:', userId)
          }
        }

        if (updateError) {
          return NextResponse.json({ error: 'Failed to update user role' }, { status: 500 })
        }

        // Store subscription info
        if (session.subscription) {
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
          } else {
            console.log('Successfully stored subscription info:', userId)
          }
        }

        // Log audit event
        try {
          await supabaseAdmin.rpc('log_audit_event', {
            p_user_id: userId,
            p_action: 'pro_subscription_activated',
            p_entity_type: 'subscription',
            p_entity_id: session.subscription as string,
            p_details: { planType, sessionId: session.id },
          })
        } catch (auditError) {
          console.error('Error logging audit event:', auditError)
          // Don't fail the webhook if audit logging fails
        }

        break
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription
        const userId = subscription.metadata?.userId

        if (userId) {
          if (event.type === 'customer.subscription.deleted') {
            // Downgrade to free
            const { error: roleError } = await supabaseAdmin
              .from('user_roles')
              .update({
                plan: 'free',
                pro_plan_type: null,
                pro_since: null,
                updated_at: new Date().toISOString(),
              })
              .eq('user_id', userId)

            if (roleError) {
              console.error('Error downgrading user to free:', roleError)
            }

            // Update subscription status
            const { error: subError } = await supabaseAdmin
              .from('subscriptions')
              .update({ status: 'canceled' })
              .eq('user_id', userId)

            if (subError) {
              console.error('Error updating subscription status:', subError)
            }
          } else {
            // Update subscription info
            const { error } = await supabaseAdmin
              .from('subscriptions')
              .update({
                status: subscription.status,
                current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
                current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
              })
              .eq('stripe_subscription_id', subscription.id)

            if (error) {
              console.error('Error updating subscription:', error)
            }
          }
        }
        break
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice
        const subscriptionId = invoice.subscription as string

        if (subscriptionId && stripe) {
          try {
            const subscription = await stripe.subscriptions.retrieve(subscriptionId)
            const userId = subscription.metadata?.userId

            if (userId) {
              // Update subscription period
              const { error } = await supabaseAdmin
                .from('subscriptions')
                .update({
                  current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
                  current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
                  status: 'active',
                })
                .eq('stripe_subscription_id', subscriptionId)

              if (error) {
                console.error('Error updating subscription period:', error)
              }
            }
          } catch (err) {
            console.error('Error processing invoice.payment_succeeded:', err)
          }
        }
        break
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice
        const subscriptionId = invoice.subscription as string

        if (subscriptionId && stripe) {
          try {
            const subscription = await stripe.subscriptions.retrieve(subscriptionId)
            const userId = subscription.metadata?.userId

            if (userId) {
              // Update subscription status
              const { error } = await supabaseAdmin
                .from('subscriptions')
                .update({ status: 'past_due' })
                .eq('stripe_subscription_id', subscriptionId)

              if (error) {
                console.error('Error updating subscription status:', error)
              }
            }
          } catch (err) {
            console.error('Error processing invoice.payment_failed:', err)
          }
        }
        break
      }

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    return NextResponse.json({ received: true })
  } catch (error: any) {
    console.error('Error processing webhook:', error)
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    )
  }
}

