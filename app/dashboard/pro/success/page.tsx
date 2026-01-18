'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { CheckCircle, Loader2 } from 'lucide-react'
import Link from 'next/link'

export default function ProSuccessPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, loading: authLoading } = useAuth()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('Verifying your payment...')

  useEffect(() => {
    let isMounted = true
    let timeoutId: NodeJS.Timeout | null = null

    const verifyPayment = async () => {
      const sessionId = searchParams.get('session_id')

      if (!sessionId) {
        if (isMounted) {
          setStatus('error')
          setMessage('No session ID found. Please contact support if you completed payment.')
        }
        return
      }

      // Wait for auth to finish loading
      if (authLoading) {
        if (isMounted) {
          setMessage('Loading user information...')
        }
        // Wait up to 5 seconds for auth to load
        let waitCount = 0
        while (authLoading && waitCount < 10 && isMounted) {
          await new Promise(resolve => setTimeout(resolve, 500))
          waitCount++
        }
      }

      // Check if user is available after loading
      if (!user && isMounted) {
        setStatus('error')
        setMessage('Please log in to verify your payment. Redirecting to login...')
        setTimeout(() => {
          router.push('/login')
        }, 2000)
        return
      }

      // Set a timeout to prevent infinite loading
      timeoutId = setTimeout(() => {
        if (isMounted) {
          setStatus('error')
          setMessage('Verification is taking longer than expected. Please refresh the page or check your Pro status.')
        }
      }, 15000) // 15 second timeout

      try {
        // First, verify payment directly with Stripe (more reliable than waiting for webhook)
        if (isMounted) {
          setMessage('Verifying payment with Stripe...')
        }

        if (!user) {
          if (timeoutId) clearTimeout(timeoutId)
          setStatus('error')
          setMessage('Please log in to verify your payment.')
          return
        }
        
        const verifyResponse = await fetch('/api/stripe/verify-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sessionId,
            userId: user.id,
          }),
        })

        if (!isMounted) return

        if (verifyResponse.ok) {
          const verifyData = await verifyResponse.json()
          console.log('Verify response data:', verifyData)
          
          if (verifyData.success === true && verifyData.isPro === true) {
            if (timeoutId) clearTimeout(timeoutId)
            setStatus('success')
            setMessage('Welcome to Pro Mode! Your subscription is now active.')
            return
          } 
          
          // If success is explicitly false, show error immediately
          if (verifyData.success === false) {
            console.error('Verification unsuccessful:', verifyData)
            if (timeoutId) clearTimeout(timeoutId)
            setStatus('error')
            if (verifyData.error) {
              setMessage(`Verification failed: ${verifyData.error}. ${verifyData.details || verifyData.troubleshooting || 'Please contact support.'}`)
            } else {
              setMessage(`Payment verification issue: ${verifyData.message || 'Payment status is not complete'}. ${verifyData.details || 'Please wait a moment and refresh.'}`)
            }
            return
          }
          
          // If success is undefined or not set, continue to fallback checks
          console.warn('Verify response missing success field, continuing to fallback checks:', verifyData)
        } else {
          const errorData = await verifyResponse.json().catch(() => ({}))
          console.error('Verify response error:', verifyResponse.status, errorData)
          
          // Handle different error status codes
          if (verifyResponse.status === 500) {
            if (timeoutId) clearTimeout(timeoutId)
            setStatus('error')
            // Show detailed error message if available
            if (errorData.details) {
              setMessage(`${errorData.error || 'Server error'}: ${errorData.details} ${errorData.troubleshooting || ''}`)
            } else if (errorData.error) {
              setMessage(`Server error: ${errorData.error}. ${errorData.details || 'Please contact support.'}`)
            } else {
              setMessage(`Server error: Failed to verify payment. Please check the console for details or contact support.`)
            }
            return
          } else if (verifyResponse.status === 400 || verifyResponse.status === 403) {
            if (timeoutId) clearTimeout(timeoutId)
            setStatus('error')
            setMessage(`${errorData.error || 'Verification failed'}: ${errorData.details || errorData.message || 'Please contact support.'}`)
            return
          }
        }

        // Fallback: Check if user is now Pro (webhook might have processed)
        await new Promise(resolve => setTimeout(resolve, 1000))
        if (!isMounted) return
        
        const statusResponse = await fetch('/api/admin/check-pro-status')
        if (statusResponse.ok) {
          const statusData = await statusResponse.json()
          if (statusData.isPro) {
            if (timeoutId) clearTimeout(timeoutId)
            setStatus('success')
            setMessage('Welcome to Pro Mode! Your subscription is now active.')
            return
          }
        }

        // If still not Pro, wait a bit more and retry verification once
        if (isMounted) {
          setMessage('Payment received! Activating your Pro subscription...')
        }
        await new Promise(resolve => setTimeout(resolve, 2000))
        if (!isMounted) return

        // Retry verification
        const retryVerifyResponse = await fetch('/api/stripe/verify-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sessionId,
            userId: user.id,
          }),
        })

        if (!isMounted) return

        if (retryVerifyResponse.ok) {
          const retryData = await retryVerifyResponse.json()
          console.log('Retry verify response data:', retryData)
          if (retryData.success && retryData.isPro) {
            if (timeoutId) clearTimeout(timeoutId)
            setStatus('success')
            setMessage('Welcome to Pro Mode! Your subscription is now active.')
            return
          } else if (retryData.error) {
            if (timeoutId) clearTimeout(timeoutId)
            setStatus('error')
            setMessage(`Activation failed: ${retryData.error}. ${retryData.details || 'Please contact support.'}`)
            return
          } else if (!retryData.success) {
            console.error('Retry verification unsuccessful:', retryData)
            // Continue to final check
          }
        } else {
          const retryErrorData = await retryVerifyResponse.json().catch(() => ({}))
          console.error('Retry verify response error:', retryVerifyResponse.status, retryErrorData)
          // Continue to final check
        }

        // Final check
        const finalStatusResponse = await fetch('/api/admin/check-pro-status')
        if (finalStatusResponse.ok) {
          const finalData = await finalStatusResponse.json()
          if (finalData.isPro) {
            if (timeoutId) clearTimeout(timeoutId)
            setStatus('success')
            setMessage('Welcome to Pro Mode! Your subscription is now active.')
            return
          }
        }

        // If we get here, payment was successful but activation failed
        if (timeoutId) clearTimeout(timeoutId)
        if (isMounted) {
          setStatus('error')
          setMessage('Payment received but activation is pending. Your account will be upgraded shortly. Please refresh the page in a moment or contact support if the issue persists.')
        }
      } catch (error) {
        console.error('Error verifying payment:', error)
        if (timeoutId) clearTimeout(timeoutId)
        if (isMounted) {
          setStatus('error')
          setMessage(`Error verifying payment: ${error instanceof Error ? error.message : 'Unknown error'}. If you completed payment, please refresh the page or contact support.`)
        }
      }
    }

    // Start verification - will wait for user if needed
    if (!authLoading) {
      verifyPayment()
    }

    return () => {
      isMounted = false
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
    }
  }, [searchParams, user, authLoading])

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full">
        {status === 'loading' && (
          <div className="text-center">
            <Loader2 className="h-16 w-16 text-blue-600 animate-spin mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Processing Payment</h2>
            <p className="text-gray-600 mb-2">{message}</p>
            {authLoading && (
              <p className="text-sm text-gray-500 mb-2">Loading user information...</p>
            )}
            <p className="text-sm text-gray-500 mb-4">This may take a few moments...</p>
            <div className="space-y-2 mt-4">
              <button
                onClick={() => {
                  setStatus('error')
                  setMessage('Verification cancelled. Please check your Pro status manually.')
                }}
                className="text-sm text-gray-600 hover:text-gray-800 underline block"
              >
                Cancel & Check Status
              </button>
              <Link
                href="/dashboard/pro"
                className="text-sm text-blue-600 hover:text-blue-800 underline block"
              >
                Go to Pro Page
              </Link>
            </div>
          </div>
        )}

        {status === 'success' && (
          <div className="text-center">
            <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Payment Successful!</h2>
            <p className="text-gray-600 mb-6">{message}</p>
            <div className="space-y-3">
              <Link
                href="/dashboard/pro"
                className="block w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Go to Pro Dashboard
              </Link>
              <Link
                href="/dashboard"
                className="block w-full bg-gray-200 text-gray-800 py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Back to Dashboard
              </Link>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="text-center">
            <div className="h-16 w-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-red-600 text-2xl">!</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Verification Issue</h2>
            <p className="text-gray-600 mb-6">{message}</p>
            <div className="space-y-3">
              <button
                onClick={async () => {
                  const sessionId = searchParams.get('session_id')
                  if (sessionId && user) {
                    setStatus('loading')
                    setMessage('Retrying verification...')
                    try {
                      const verifyResponse = await fetch('/api/stripe/verify-session', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                          sessionId,
                          userId: user.id,
                        }),
                      })
                      const verifyData = await verifyResponse.json()
                      if (verifyData.success && verifyData.isPro) {
                        setStatus('success')
                        setMessage('Welcome to Pro Mode! Your subscription is now active.')
                      } else {
                        setStatus('error')
                        setMessage(`Retry failed: ${verifyData.error || verifyData.message || 'Unknown error'}. ${verifyData.details || ''}`)
                      }
                    } catch (error) {
                      setStatus('error')
                      setMessage(`Retry error: ${error instanceof Error ? error.message : 'Unknown error'}`)
                    }
                  } else {
                    router.push('/dashboard/pro')
                  }
                }}
                className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Retry Verification
              </button>
              <button
                onClick={() => router.push('/dashboard/pro')}
                className="w-full bg-gray-200 text-gray-800 py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Check Pro Status
              </button>
              <Link
                href="/dashboard"
                className="block w-full bg-gray-200 text-gray-800 py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Back to Dashboard
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

