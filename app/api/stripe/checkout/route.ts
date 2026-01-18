import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

// Validate Stripe secret key
const stripeSecretKey = process.env.STRIPE_SECRET_KEY
if (!stripeSecretKey) {
  console.error('STRIPE_SECRET_KEY is not set in environment variables')
}

const stripe = stripeSecretKey ? new Stripe(stripeSecretKey, {
  apiVersion: '2023-10-16',
}) : null

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// Pricing configuration
const PRICING = {
  monthly: {
    amount: 2900, // $29.00 in cents
    priceId: process.env.STRIPE_PRICE_ID_MONTHLY || '',
  },
  yearly: {
    amount: 28800, // $288.00 in cents (save 20%)
    priceId: process.env.STRIPE_PRICE_ID_YEARLY || '',
  },
}

export async function POST(request: Request) {
  try {
    // Check if Stripe is configured - try reading from env again in case it wasn't loaded at module level
    const stripeKey = process.env.STRIPE_SECRET_KEY || stripeSecretKey
    
    if (!stripeKey) {
      console.error('Stripe is not configured. STRIPE_SECRET_KEY is missing.')
      console.error('Available env vars:', Object.keys(process.env).filter(k => k.includes('STRIPE')))
      return NextResponse.json(
        { 
          error: 'Payment system is not configured. Please contact support.',
          details: 'STRIPE_SECRET_KEY environment variable is missing. Please add it to your .env.local file and restart the server.',
          troubleshooting: 'Make sure .env.local exists in the root directory, contains STRIPE_SECRET_KEY=sk_test_..., and restart the server with npm run dev'
        },
        { status: 500 }
      )
    }

    // Initialize Stripe if not already initialized
    const stripeInstance = stripe || new Stripe(stripeKey, {
      apiVersion: '2023-10-16',
    })

    const { plan, userId, userEmail } = await request.json() as {
      plan: 'monthly' | 'yearly'
      userId: string
      userEmail: string
    }

    if (!plan || !userId || !userEmail) {
      return NextResponse.json(
        { error: 'Missing required parameters' },
        { status: 400 }
      )
    }

    if (plan !== 'monthly' && plan !== 'yearly') {
      return NextResponse.json(
        { error: 'Invalid plan type' },
        { status: 400 }
      )
    }

    const pricing = PRICING[plan]
    // Get base URL - prioritize NEXT_PUBLIC_APP_URL, then try to construct from request
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 
                    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ||
                    (request.headers.get('origin') || 'http://localhost:3000')

    // Create Stripe Checkout Session
    const session = await stripeInstance.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'Pro Mode',
              description: `Pro Mode ${plan === 'monthly' ? 'Monthly' : 'Yearly'} Subscription`,
            },
            unit_amount: pricing.amount,
            recurring: plan === 'monthly' 
              ? { interval: 'month' }
              : { interval: 'year' },
          },
          quantity: 1,
        },
      ],
      mode: plan === 'monthly' ? 'subscription' : 'subscription',
      customer_email: userEmail,
      success_url: `${baseUrl}/dashboard/pro/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/dashboard/pro?canceled=true`,
      metadata: {
        userId,
        planType: plan,
      },
      subscription_data: {
        metadata: {
          userId,
          planType: plan,
        },
      },
    })

    return NextResponse.json({ sessionId: session.id, url: session.url })
  } catch (error: any) {
    console.error('Error creating Stripe checkout session:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to create checkout session' },
      { status: 500 }
    )
  }
}

