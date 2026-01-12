'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { FinancialRecord } from '@/lib/types'
import { isProUser } from '@/lib/admin'
import { formatCurrencyWithSymbol, getCurrency, getCurrencyInfo } from '@/lib/currency'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart } from 'recharts'
import { format, subDays, subMonths, startOfMonth, endOfMonth } from 'date-fns'
import { TrendingUp, TrendingDown, DollarSign, Receipt, FileText, Clock } from 'lucide-react'

export default function DashboardPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [records, setRecords] = useState<FinancialRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [isPro, setIsPro] = useState(false)
  const [currency, setCurrency] = useState<string>('USD')
  const [isDarkMode, setIsDarkMode] = useState(false)

  // Check for dark mode
  useEffect(() => {
    const checkDarkMode = () => {
      setIsDarkMode(document.documentElement.classList.contains('dark'))
    }
    
    checkDarkMode()
    const observer = new MutationObserver(checkDarkMode)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    })
    
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (user) {
      fetchRecords()
      checkProStatus()
      
      // Check for plan changes periodically
      const planCheckInterval = setInterval(() => {
        checkProStatus()
      }, 5000)

      // Refresh plan when page becomes visible
      const handleVisibilityChange = () => {
        if (!document.hidden) {
          checkProStatus()
        }
      }

      document.addEventListener('visibilitychange', handleVisibilityChange)

      return () => {
        clearInterval(planCheckInterval)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
      }
    }
    // Load currency preference
    const savedCurrency = typeof window !== 'undefined' ? localStorage.getItem('currency') || 'USD' : 'USD'
    setCurrency(savedCurrency)
    
    // Listen for currency changes
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'currency') {
        setCurrency(e.newValue || 'USD')
      }
    }
    
    // Custom event listener for same-window changes
    const handleCurrencyChange = () => {
      const currentCurrency = localStorage.getItem('currency') || 'USD'
      setCurrency(currentCurrency)
    }
    
    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('currencyChanged', handleCurrencyChange)
    
    // Check for currency changes periodically
    const interval = setInterval(() => {
      const currentCurrency = localStorage.getItem('currency') || 'USD'
      if (currentCurrency !== currency) {
        setCurrency(currentCurrency)
      }
    }, 500)
    
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('currencyChanged', handleCurrencyChange)
      clearInterval(interval)
    }
  }, [user, currency])

  const fetchRecords = async () => {
    if (!user) return

    const { data, error } = await supabase
      .from('financial_records')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: false })

    if (error) {
      console.error('Error fetching records:', error)
    } else {
      setRecords(data || [])
    }
    setLoading(false)
  }

  const checkProStatus = async () => {
    if (!user) return
    try {
      const proStatus = await isProUser(user.id)
      setIsPro(proStatus)
    } catch (error) {
      console.error('Error checking Pro status:', error)
    }
  }

  const handleUpgradeClick = () => {
    router.push('/dashboard/pro')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  // Calculate statistics
  const totalIncome = records
    .filter((r) => r.type === 'invoice')
    .reduce((sum, r) => sum + r.amount, 0)
  
  const totalExpenses = records
    .filter((r) => r.type === 'expense')
    .reduce((sum, r) => sum + r.amount, 0)
  
  const netIncome = totalIncome - totalExpenses
  const totalRecords = records.length

  // Calculate percentage changes (mock data for now - you can calculate based on previous period)
  const incomeChange = 8 // +8%
  const expensesChange = -5 // -5%
  const recordsChange = 16 // +16%
  const avgChange = 4 // +4%

  // Prepare chart data for last 30 days
  const last30Days = Array.from({ length: 30 }, (_, i) => {
    const date = format(subDays(new Date(), 29 - i), 'yyyy-MM-dd')
    const dayRecords = records.filter((r) => r.date === date)
    return {
      date: format(subDays(new Date(), 29 - i), 'MMM dd'),
      fullDate: date,
      revenue: dayRecords.filter((r) => r.type === 'invoice').reduce((sum, r) => sum + r.amount, 0),
      expenses: dayRecords.filter((r) => r.type === 'expense').reduce((sum, r) => sum + r.amount, 0),
    }
  })

  // Monthly data for bar chart
  const monthlyData = Array.from({ length: 12 }, (_, i) => {
    const monthStart = startOfMonth(subMonths(new Date(), 11 - i))
    const monthEnd = endOfMonth(monthStart)
    const monthRecords = records.filter((r) => {
      const recordDate = new Date(r.date)
      return recordDate >= monthStart && recordDate <= monthEnd
    })
    return {
      month: format(monthStart, 'MMM'),
      created: monthRecords.filter((r) => r.type === 'invoice').length,
      paid: monthRecords.filter((r) => r.type === 'expense').length,
    }
  })

  const StatCard = ({ 
    title, 
    value, 
    change, 
    changeLabel, 
    icon: Icon, 
    trend 
  }: { 
    title: string
    value: string
    change: number
    changeLabel: string
    icon: React.ElementType
    trend: 'up' | 'down'
  }) => {
    const isPositive = change > 0
    const TrendIcon = trend === 'up' ? TrendingUp : TrendingDown

    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 sm:p-6 border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1 min-w-0">
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mb-2 font-medium">{title}</p>
            <p className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white truncate">{value}</p>
          </div>
          <div className={`p-2.5 sm:p-3 rounded-xl flex-shrink-0 ${isPositive ? 'bg-green-50 dark:bg-green-900/30' : 'bg-red-50 dark:bg-red-900/30'}`}>
            <Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`} />
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className={`flex items-center gap-1 ${isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
            <TrendIcon className="w-4 h-4" />
            <span className="text-xs sm:text-sm font-semibold">{isPositive ? '+' : ''}{change}%</span>
          </div>
          <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">{changeLabel}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-2">Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Welcome back! Here's your financial overview.</p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6 sm:mb-8">
          <StatCard
            title="Total Revenue"
            value={formatCurrencyWithSymbol(totalIncome, currency)}
            change={incomeChange}
            changeLabel={`+ ${formatCurrencyWithSymbol(totalIncome * 0.08, currency)} Revenue`}
            icon={DollarSign}
            trend="up"
          />
          <StatCard
            title="Total Expenses"
            value={formatCurrencyWithSymbol(totalExpenses, currency)}
            change={expensesChange}
            changeLabel={`+ ${formatCurrencyWithSymbol(Math.abs(totalExpenses * 0.05), currency)} Expenses`}
            icon={Receipt}
            trend="down"
          />
          <StatCard
            title="Total Records"
            value={totalRecords.toString()}
            change={recordsChange}
            changeLabel={`+ ${Math.floor(totalRecords * 0.16)} Records`}
            icon={FileText}
            trend="up"
          />
          <StatCard
            title="Net Income"
            value={formatCurrencyWithSymbol(netIncome, currency)}
            change={avgChange}
            changeLabel={`+ ${formatCurrencyWithSymbol(netIncome * 0.04, currency)} Net`}
            icon={Clock}
            trend="up"
          />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
          {/* Total Revenue Chart */}
          <div className="bg-white dark:bg-gray-800 rounded-xl p-5 sm:p-6 border border-gray-200 dark:border-gray-700 shadow-sm">
            <div className="flex items-center justify-between mb-5 sm:mb-6">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">Total Revenue</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Last 30 days</p>
              </div>
              <div className="flex items-center gap-2">
                <button className="px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors font-medium">
                  Filter
                </button>
                <button className="px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors font-medium">
                  Manage
                </button>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={last30Days}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#374151' : '#f0f0f0'} />
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }}
                  axisLine={{ stroke: isDarkMode ? '#4b5563' : '#e5e7eb' }}
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }}
                  axisLine={{ stroke: isDarkMode ? '#4b5563' : '#e5e7eb' }}
                  tickFormatter={(value) => {
                    const currencyInfo = getCurrencyInfo(currency)
                    if (value >= 1000) return `${currencyInfo.symbol}${(value / 1000).toFixed(1)}K`
                    return `${currencyInfo.symbol}${value.toFixed(0)}`
                  }}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: isDarkMode ? '#1f2937' : 'white',
                    border: isDarkMode ? '1px solid #4b5563' : '1px solid #e5e7eb',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                    color: isDarkMode ? '#f3f4f6' : '#111827'
                  }}
                  formatter={(value: number) => formatCurrencyWithSymbol(value, currency)}
                />
                <Area 
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="#3b82f6" 
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorRevenue)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Records Created Chart */}
          <div className="bg-white dark:bg-gray-800 rounded-xl p-5 sm:p-6 border border-gray-200 dark:border-gray-700 shadow-sm">
            <div className="flex items-center justify-between mb-5 sm:mb-6">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">Records Created</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Monthly overview</p>
              </div>
              <select className="px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium">
                <option>Yearly</option>
                <option>Monthly</option>
                <option>Weekly</option>
              </select>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#374151' : '#f0f0f0'} />
                <XAxis 
                  dataKey="month" 
                  tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }}
                  axisLine={{ stroke: isDarkMode ? '#4b5563' : '#e5e7eb' }}
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }}
                  axisLine={{ stroke: isDarkMode ? '#4b5563' : '#e5e7eb' }}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: isDarkMode ? '#1f2937' : 'white',
                    border: isDarkMode ? '1px solid #4b5563' : '1px solid #e5e7eb',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                    color: isDarkMode ? '#f3f4f6' : '#111827'
                  }}
                />
                <Legend 
                  wrapperStyle={{ paddingTop: '20px', color: isDarkMode ? '#f3f4f6' : '#111827' }}
                  iconType="circle"
                />
                <Bar dataKey="created" stackId="a" fill="#93c5fd" radius={[4, 4, 0, 0]} name="Created" />
                <Bar dataKey="paid" stackId="a" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Paid" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pro Mode Card - Only show for Free plan users */}
        {!isPro && (
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl p-6 sm:p-8 text-white relative overflow-hidden shadow-lg">
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white/20 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-bold">Pro Mode</h3>
                  <p className="text-xs sm:text-sm text-blue-100">Unlock premium features</p>
                </div>
              </div>
              <p className="text-sm sm:text-base text-blue-100 mb-6">Upgrade now to unlock all features you need.</p>
              <button 
                onClick={handleUpgradeClick}
                className="px-5 sm:px-6 py-2.5 sm:py-3 bg-white text-blue-600 font-bold rounded-lg hover:bg-blue-50 transition-all shadow-md hover:shadow-lg active:scale-95"
              >
                Unlock Now →
              </button>
            </div>
            <div className="absolute right-0 top-0 bottom-0 w-64 opacity-20">
              <svg viewBox="0 0 200 200" className="w-full h-full">
                <path
                  d="M50,50 Q100,0 150,50 T250,50"
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                  className="animate-pulse"
                />
                <path
                  d="M30,100 Q80,50 130,100 T230,100"
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                  className="animate-pulse"
                  style={{ animationDelay: '0.5s' }}
                />
              </svg>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
