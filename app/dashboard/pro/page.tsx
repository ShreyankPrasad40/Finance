'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { isProUser, getUserPlan } from '@/lib/admin'
import { 
  Check, 
  X, 
  Crown, 
  Zap, 
  BarChart3, 
  FileText, 
  Users, 
  Headphones, 
  Palette,
  ArrowRight,
  Star,
  TrendingUp,
  Shield,
  Globe
} from 'lucide-react'

const FEATURES = {
  free: [
    { name: 'Basic Records', included: true },
    { name: 'Limited Analytics', included: true },
    { name: 'Basic Reports', included: true },
    { name: 'Email Support', included: true },
    { name: 'Standard Branding', included: true },
    { name: 'Single User', included: true },
    { name: 'Unlimited Records', included: false },
    { name: 'Advanced Analytics', included: false },
    { name: 'PDF Export', included: false },
    { name: 'Multi-user Access', included: false },
    { name: 'Priority Support', included: false },
    { name: 'Custom Branding', included: false },
  ],
  pro: [
    { name: 'Basic Records', included: true },
    { name: 'Limited Analytics', included: true },
    { name: 'Basic Reports', included: true },
    { name: 'Email Support', included: true },
    { name: 'Standard Branding', included: true },
    { name: 'Single User', included: true },
    { name: 'Unlimited Records', included: true },
    { name: 'Advanced Analytics', included: true },
    { name: 'PDF Export', included: true },
    { name: 'Multi-user Access', included: true },
    { name: 'Priority Support', included: true },
    { name: 'Custom Branding', included: true },
  ],
}

const PRO_FEATURES_DETAIL = [
  {
    icon: Zap,
    title: 'Unlimited Records',
    description: 'Add as many financial records as you need. No limits on invoices, expenses, or transactions.',
    color: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20',
  },
  {
    icon: BarChart3,
    title: 'Advanced Analytics',
    description: 'Get deeper insights with advanced charts, forecasting, trend analysis, and predictive analytics.',
    color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20',
  },
  {
    icon: FileText,
    title: 'Export PDF',
    description: 'Export any report, invoice, or statement as a professional PDF document with your branding.',
    color: 'text-red-600 bg-red-50 dark:bg-red-900/20',
  },
  {
    icon: Users,
    title: 'Multi-user Access',
    description: 'Invite team members, assign roles, and collaborate on financial management with up to 10 users.',
    color: 'text-green-600 bg-green-50 dark:bg-green-900/20',
  },
  {
    icon: Headphones,
    title: 'Priority Support',
    description: 'Get priority email support with faster response times and dedicated account management.',
    color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20',
  },
  {
    icon: Palette,
    title: 'Custom Branding',
    description: 'Customize your dashboard with your logo, colors, and company branding for a professional look.',
    color: 'text-pink-600 bg-pink-50 dark:bg-pink-900/20',
  },
]

export default function ProModePage() {
  const { user } = useAuth()
  const [isPro, setIsPro] = useState(false)
  const [loading, setLoading] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly')
  const [planDetails, setPlanDetails] = useState<{
    plan: 'free' | 'pro'
    pro_plan_type?: 'monthly' | 'yearly' | null
    pro_since?: string | null
  } | null>(null)

  useEffect(() => {
    if (user) {
      checkProStatus()
    }
    
    // Check if payment was canceled
    const urlParams = new URLSearchParams(window.location.search)
    if (urlParams.get('canceled') === 'true') {
      alert('Payment was canceled. You can try again anytime.')
      // Remove the canceled parameter from URL
      window.history.replaceState({}, '', '/dashboard/pro')
    }
  }, [user])

  const checkProStatus = async () => {
    if (!user) return

    // Check database first (user_roles table) - this is the source of truth
    const proStatus = await isProUser(user.id)
    const planInfo = await getUserPlan(user.id)
    
    setIsPro(proStatus)
    setPlanDetails(planInfo)
  }

  const handleUpgrade = async (plan: 'monthly' | 'yearly') => {
    if (!user) return

    // Check if already Pro
    const currentStatus = await isProUser(user.id)
    if (currentStatus) {
      alert('You are already on Pro Mode!')
      await checkProStatus() // Refresh status
      return
    }

    setLoading(true)
    try {
      // Get user email
      const userEmail = user.email || user.user_metadata?.email
      if (!userEmail) {
        alert('Please ensure your account has an email address.')
        setLoading(false)
        return
      }

      // Create Stripe checkout session
      const response = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          plan,
          userId: user.id,
          userEmail,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create checkout session')
      }

      // Redirect to Stripe Checkout
      if (data.url) {
        window.location.href = data.url
      } else {
        throw new Error('No checkout URL received')
      }
    } catch (error: any) {
      console.error('Error upgrading:', error)
      alert(`Error processing upgrade: ${error.message || 'Please try again.'}`)
      setLoading(false)
    }
  }

  const handleCancelPro = async () => {
    if (!confirm('Are you sure you want to cancel your Pro subscription? You will lose access to Pro features at the end of your billing period.')) {
      return
    }

    setLoading(true)
    try {
      // Update user_roles table (source of truth)
      const { data: existing } = await supabase
        .from('user_roles')
        .select('id')
        .eq('user_id', user!.id)
        .single()

      if (existing) {
        await supabase
          .from('user_roles')
          .update({
            plan: 'free',
            pro_plan_type: null,
            pro_since: null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id)
      }

      // Also update metadata for backward compatibility
      await supabase.auth.updateUser({
        data: {
          is_pro: false,
          pro_plan: null,
        },
      })

      setIsPro(false)
      await checkProStatus() // Refresh status
      alert('Pro subscription cancelled. You will retain access until the end of your billing period.')
    } catch (error) {
      console.error('Error cancelling subscription:', error)
      alert('Error cancelling subscription. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (isPro) {
    return (
      <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
        <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
          <div className="bg-gradient-to-r from-yellow-400 to-orange-500 rounded-xl p-8 mb-6 text-white">
            <div className="flex items-center gap-3 mb-4">
              <Crown className="w-8 h-8" />
              <h1 className="text-3xl font-bold">Pro Mode Active</h1>
            </div>
            <p className="text-lg opacity-90">
              You're enjoying all Pro features! Thank you for your subscription.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
            {PRO_FEATURES_DETAIL.map((feature, index) => {
              const Icon = feature.icon
              return (
                <div
                  key={index}
                  className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6"
                >
                  <div className={`w-12 h-12 rounded-lg ${feature.color} flex items-center justify-center mb-4`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{feature.description}</p>
                </div>
              )
            })}
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Subscription Management</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">Current Plan</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Pro Mode - {planDetails?.pro_plan_type ? planDetails.pro_plan_type.charAt(0).toUpperCase() + planDetails.pro_plan_type.slice(1) : 'Active'}
                  </p>
                  {planDetails?.pro_since && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Member since: {new Date(planDetails.pro_since).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Star className="w-5 h-5 text-yellow-500" />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">Active</span>
                </div>
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">Billing Cycle</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {planDetails?.pro_plan_type ? planDetails.pro_plan_type.charAt(0).toUpperCase() + planDetails.pro_plan_type.slice(1) : 'Monthly'} / Yearly
                  </p>
                </div>
                <button className="text-sm text-blue-600 dark:text-blue-400 hover:underline">
                  Change Plan
                </button>
              </div>
              <button
                onClick={handleCancelPro}
                disabled={loading}
                className="w-full px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Processing...' : 'Cancel Pro Subscription'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-yellow-100 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-400 rounded-full text-sm font-medium mb-4">
            <Crown className="w-4 h-4" />
            Upgrade to Pro Mode
          </div>
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Unlock Advanced Features
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Take your financial management to the next level with unlimited records, advanced analytics, and more.
          </p>
        </div>

        {/* Pricing Toggle */}
        <div className="flex justify-center mb-8">
          <div className="inline-flex bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-1">
            <button
              onClick={() => setSelectedPlan('monthly')}
              className={`px-6 py-2 rounded-md font-medium transition-colors ${
                selectedPlan === 'monthly'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setSelectedPlan('yearly')}
              className={`px-6 py-2 rounded-md font-medium transition-colors ${
                selectedPlan === 'yearly'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              Yearly
              <span className="ml-2 text-xs bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 px-2 py-0.5 rounded">
                Save 20%
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {/* Free Plan */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-8">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Free Plan</h3>
            <div className="mb-6">
              <span className="text-4xl font-bold text-gray-900 dark:text-white">$0</span>
              <span className="text-gray-600 dark:text-gray-400">/month</span>
            </div>
            <ul className="space-y-3 mb-6">
              {FEATURES.free.map((feature, index) => (
                <li key={index} className="flex items-center gap-2">
                  {feature.included ? (
                    <Check className="w-5 h-5 text-green-600" />
                  ) : (
                    <X className="w-5 h-5 text-gray-400" />
                  )}
                  <span
                    className={`text-sm ${
                      feature.included
                        ? 'text-gray-900 dark:text-white'
                        : 'text-gray-400 line-through'
                    }`}
                  >
                    {feature.name}
                  </span>
                </li>
              ))}
            </ul>
            <button
              disabled
              className="w-full px-6 py-3 bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500 rounded-lg font-medium cursor-not-allowed"
            >
              Current Plan
            </button>
          </div>

          {/* Pro Plan */}
          <div className="bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl border-2 border-blue-500 p-8 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-yellow-400 text-yellow-900 px-4 py-1 text-xs font-bold rounded-bl-lg">
              POPULAR
            </div>
            <h3 className="text-xl font-semibold mb-2">Pro Mode</h3>
            <div className="mb-6">
              <span className="text-4xl font-bold">
                ${selectedPlan === 'monthly' ? '29' : '24'}
              </span>
              <span className="opacity-90">/month</span>
              {selectedPlan === 'yearly' && (
                <p className="text-sm opacity-75 mt-1">Billed annually ($288/year)</p>
              )}
            </div>
            <ul className="space-y-3 mb-6">
              {FEATURES.pro.map((feature, index) => (
                <li key={index} className="flex items-center gap-2">
                  <Check className="w-5 h-5" />
                  <span className="text-sm">{feature.name}</span>
                </li>
              ))}
            </ul>
            <button
              onClick={() => handleUpgrade(selectedPlan)}
              disabled={loading}
              className="w-full px-6 py-3 bg-white text-blue-600 rounded-lg font-semibold hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? 'Processing...' : (
                <>
                  Upgrade to Pro
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Feature Details */}
        <div className="mb-12">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 text-center">
            Everything You Get with Pro Mode
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PRO_FEATURES_DETAIL.map((feature, index) => {
              const Icon = feature.icon
              return (
                <div
                  key={index}
                  className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 hover:shadow-lg transition-shadow"
                >
                  <div className={`w-12 h-12 rounded-lg ${feature.color} flex items-center justify-center mb-4`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{feature.description}</p>
                </div>
              )
            })}
          </div>
        </div>

        {/* Benefits Section */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-8 mb-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 text-center">
            Why Upgrade to Pro?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <TrendingUp className="w-12 h-12 text-blue-600 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Scale Your Business</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Handle unlimited transactions as your business grows without worrying about limits.
              </p>
            </div>
            <div className="text-center">
              <Shield className="w-12 h-12 text-green-600 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Professional Tools</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Access advanced analytics and reporting tools used by professional financial teams.
              </p>
            </div>
            <div className="text-center">
              <Globe className="w-12 h-12 text-purple-600 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Team Collaboration</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Invite team members and collaborate on financial management with role-based access.
              </p>
            </div>
          </div>
        </div>

        {/* FAQ Section */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 text-center">
            Frequently Asked Questions
          </h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                Can I cancel anytime?
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Yes, you can cancel your Pro subscription at any time. You'll retain access to Pro features until the end of your billing period.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                What payment methods do you accept?
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                We accept all major credit cards, debit cards, and PayPal. All payments are processed securely.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                Is there a free trial?
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Yes! New Pro users get a 14-day free trial. No credit card required to start your trial.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                What happens to my data if I cancel?
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Your data is always yours. You can export all your data at any time, even after canceling your subscription.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

