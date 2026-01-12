'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function TestConnectionPage() {
  const [status, setStatus] = useState<string>('Testing...')
  const [envVars, setEnvVars] = useState<{ url: string; key: string } | null>(null)

  useEffect(() => {
    // Check environment variables
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
    
    setEnvVars({
      url: url || 'NOT SET',
      key: key ? `${key.substring(0, 20)}...` : 'NOT SET',
    })

    // Test Supabase connection
    const testConnection = async () => {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (error) {
          setStatus(`Error: ${error.message}`)
        } else {
          setStatus('✅ Supabase connection successful!')
        }
      } catch (err: any) {
        setStatus(`❌ Connection failed: ${err.message}`)
      }
    }

    testConnection()
  }, [])

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-8">
      <div className="max-w-2xl mx-auto bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        <h1 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white">Supabase Connection Test</h1>
        
        <div className="space-y-4">
          <div>
            <h2 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">Environment Variables:</h2>
            <div className="bg-gray-100 dark:bg-gray-700 p-3 rounded">
              <p className="text-sm">
                <strong>URL:</strong> {envVars?.url || 'Loading...'}
              </p>
              <p className="text-sm">
                <strong>Key:</strong> {envVars?.key || 'Loading...'}
              </p>
            </div>
          </div>

          <div>
            <h2 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">Connection Status:</h2>
            <p className="text-lg">{status}</p>
          </div>

          <div className="mt-6">
            <a
              href="/login"
              className="text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              ← Back to Login
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

