'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { FinancialRecord } from '@/lib/types'
import { formatCurrencyWithSymbol, getCurrency } from '@/lib/currency'
import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { format, subMonths, startOfMonth, endOfMonth, eachMonthOfInterval } from 'date-fns'
import { TrendingUp, TrendingDown, AlertTriangle, DollarSign, ArrowUp, ArrowDown } from 'lucide-react'

const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16']

// Common expense categories
const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Transportation',
  'Shopping',
  'Bills & Utilities',
  'Entertainment',
  'Healthcare',
  'Education',
  'Travel',
  'Other',
]

// Extract category from record (using description or title)
const getCategory = (record: FinancialRecord): string => {
  const text = `${record.title} ${record.description || ''}`.toLowerCase()
  
  if (text.includes('food') || text.includes('restaurant') || text.includes('dining') || text.includes('grocery')) {
    return 'Food & Dining'
  }
  if (text.includes('transport') || text.includes('gas') || text.includes('uber') || text.includes('taxi') || text.includes('fuel')) {
    return 'Transportation'
  }
  if (text.includes('shop') || text.includes('purchase') || text.includes('buy')) {
    return 'Shopping'
  }
  if (text.includes('bill') || text.includes('utility') || text.includes('electric') || text.includes('water') || text.includes('internet')) {
    return 'Bills & Utilities'
  }
  if (text.includes('entertainment') || text.includes('movie') || text.includes('game') || text.includes('streaming')) {
    return 'Entertainment'
  }
  if (text.includes('health') || text.includes('medical') || text.includes('doctor') || text.includes('pharmacy')) {
    return 'Healthcare'
  }
  if (text.includes('education') || text.includes('course') || text.includes('school') || text.includes('tuition')) {
    return 'Education'
  }
  if (text.includes('travel') || text.includes('hotel') || text.includes('flight') || text.includes('vacation')) {
    return 'Travel'
  }
  
  return 'Other'
}

export default function InsightPage() {
  const { user } = useAuth()
  const [records, setRecords] = useState<FinancialRecord[]>([])
  const [loading, setLoading] = useState(true)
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
    }
    // Load currency preference
    const savedCurrency = typeof window !== 'undefined' ? localStorage.getItem('currency') || 'USD' : 'USD'
    setCurrency(savedCurrency)
    
    // Listen for currency changes
    const handleCurrencyChange = () => {
      const currentCurrency = localStorage.getItem('currency') || 'USD'
      setCurrency(currentCurrency)
    }
    
    window.addEventListener('currencyChanged', handleCurrencyChange)
    const interval = setInterval(() => {
      const currentCurrency = localStorage.getItem('currency') || 'USD'
      if (currentCurrency !== currency) {
        setCurrency(currentCurrency)
      }
    }, 500)
    
    return () => {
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

  if (loading) {
    return (
      <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    )
  }

  // Calculate expense category breakdown
  const expenses = records.filter((r) => r.type === 'expense')
  const categoryBreakdown = EXPENSE_CATEGORIES.map((category) => {
    const categoryExpenses = expenses.filter((e) => getCategory(e) === category)
    const total = categoryExpenses.reduce((sum, e) => sum + e.amount, 0)
    return {
      name: category,
      value: total,
      count: categoryExpenses.length,
    }
  }).filter((item) => item.value > 0)

  // Top spending categories
  const topCategories = [...categoryBreakdown]
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)

  // Monthly data for trends
  const last12Months = eachMonthOfInterval({
    start: subMonths(new Date(), 11),
    end: new Date(),
  })

  const monthlyData = last12Months.map((month) => {
    const monthStart = startOfMonth(month)
    const monthEnd = endOfMonth(month)
    const monthRecords = records.filter((r) => {
      const recordDate = new Date(r.date)
      return recordDate >= monthStart && recordDate <= monthEnd
    })

    const revenue = monthRecords
      .filter((r) => r.type === 'invoice')
      .reduce((sum, r) => sum + r.amount, 0)
    const expenses = monthRecords
      .filter((r) => r.type === 'expense')
      .reduce((sum, r) => sum + r.amount, 0)

    return {
      month: format(month, 'MMM yyyy'),
      shortMonth: format(month, 'MMM'),
      revenue,
      expenses,
      net: revenue - expenses,
    }
  })

  // Month-over-month growth
  const momGrowth = monthlyData.map((month, index) => {
    if (index === 0) {
      return { ...month, revenueGrowth: 0, expenseGrowth: 0 }
    }
    const prevMonth = monthlyData[index - 1]
    const revenueGrowth = prevMonth.revenue > 0 
      ? ((month.revenue - prevMonth.revenue) / prevMonth.revenue) * 100 
      : 0
    const expenseGrowth = prevMonth.expenses > 0 
      ? ((month.expenses - prevMonth.expenses) / prevMonth.expenses) * 100 
      : 0
    return { ...month, revenueGrowth, expenseGrowth }
  })

  // Cash flow summary
  const totalRevenue = records.filter((r) => r.type === 'invoice').reduce((sum, r) => sum + r.amount, 0)
  const totalExpenses = records.filter((r) => r.type === 'expense').reduce((sum, r) => sum + r.amount, 0)
  const netCashFlow = totalRevenue - totalExpenses
  const currentMonth = monthlyData[monthlyData.length - 1]
  const previousMonth = monthlyData[monthlyData.length - 2] || { revenue: 0, expenses: 0 }

  // Overspending highlights
  const averageMonthlyExpense = totalExpenses / Math.max(monthlyData.length, 1)
  const overspendingMonths = monthlyData.filter((m) => m.expenses > averageMonthlyExpense * 1.2)
  const topOverspendingCategories = topCategories.filter((cat) => {
    const categoryAvg = totalExpenses / EXPENSE_CATEGORIES.length
    return cat.value > categoryAvg * 1.5
  })

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-4 sm:p-6 lg:p-8">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-6">Financial Insights</h1>

        {/* Cash Flow Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-6">
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600 dark:text-gray-400">Total Revenue</p>
              <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">{formatCurrencyWithSymbol(totalRevenue, currency)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              {currentMonth.revenue > previousMonth.revenue ? (
                <span className="text-green-600 dark:text-green-400 flex items-center gap-1">
                  <ArrowUp className="w-3 h-3" />
                  {((currentMonth.revenue - previousMonth.revenue) / Math.max(previousMonth.revenue, 1) * 100).toFixed(1)}% vs last month
                </span>
              ) : (
                <span className="text-red-600 dark:text-red-400 flex items-center gap-1">
                  <ArrowDown className="w-3 h-3" />
                  {((currentMonth.revenue - previousMonth.revenue) / Math.max(previousMonth.revenue, 1) * 100).toFixed(1)}% vs last month
                </span>
              )}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600 dark:text-gray-400">Total Expenses</p>
              <TrendingDown className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">{formatCurrencyWithSymbol(totalExpenses, currency)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              {currentMonth.expenses > previousMonth.expenses ? (
                <span className="text-red-600 dark:text-red-400 flex items-center gap-1">
                  <ArrowUp className="w-3 h-3" />
                  {((currentMonth.expenses - previousMonth.expenses) / Math.max(previousMonth.expenses, 1) * 100).toFixed(1)}% vs last month
                </span>
              ) : (
                <span className="text-green-600 dark:text-green-400 flex items-center gap-1">
                  <ArrowDown className="w-3 h-3" />
                  {((currentMonth.expenses - previousMonth.expenses) / Math.max(previousMonth.expenses, 1) * 100).toFixed(1)}% vs last month
                </span>
              )}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600 dark:text-gray-400">Net Cash Flow</p>
              {netCashFlow >= 0 ? (
                <TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" />
              ) : (
                <TrendingDown className="w-5 h-5 text-red-600 dark:text-red-400" />
              )}
            </div>
            <p className={`text-2xl sm:text-3xl font-bold ${netCashFlow >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
              {formatCurrencyWithSymbol(netCashFlow, currency)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              {netCashFlow >= 0 ? 'Positive cash flow' : 'Negative cash flow'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6">
          {/* Expense Category Breakdown */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Expense Category Breakdown</h2>
            {categoryBreakdown.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">No expense data available</p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {categoryBreakdown.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => `$${value.toFixed(2)}`} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Top Spending Categories */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Top Spending Categories</h2>
            {topCategories.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">No expense data available</p>
            ) : (
              <div className="space-y-3">
                {topCategories.map((category, index) => (
                  <div key={category.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1">
                      <div
                        className="w-4 h-4 rounded"
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      ></div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{category.name}</span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">({category.count} transactions)</span>
                    </div>
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">
                      ${category.value.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Revenue vs Expenses Trend */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Revenue vs Expenses Trend</h2>
          <ResponsiveContainer width="100%" height={350}>
            <LineChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#374151' : '#f0f0f0'} />
              <XAxis dataKey="shortMonth" tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }} />
              <YAxis tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }} />
              <Tooltip
                formatter={(value: number) => `$${value.toFixed(2)}`}
                contentStyle={{
                  backgroundColor: isDarkMode ? '#1f2937' : 'white',
                  border: isDarkMode ? '1px solid #4b5563' : '1px solid #e5e7eb',
                  borderRadius: '8px',
                  color: isDarkMode ? '#f3f4f6' : '#111827'
                }}
              />
              <Legend wrapperStyle={{ color: isDarkMode ? '#f3f4f6' : '#111827' }} />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="#10b981"
                strokeWidth={2}
                name="Revenue"
                dot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="expenses"
                stroke="#ef4444"
                strokeWidth={2}
                name="Expenses"
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Month-over-Month Growth */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Month-over-Month Growth</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={momGrowth}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#374151' : '#f0f0f0'} />
              <XAxis dataKey="shortMonth" tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }} />
              <YAxis tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }} />
              <Tooltip
                formatter={(value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1)}%`}
                contentStyle={{
                  backgroundColor: isDarkMode ? '#1f2937' : 'white',
                  border: isDarkMode ? '1px solid #4b5563' : '1px solid #e5e7eb',
                  borderRadius: '8px',
                  color: isDarkMode ? '#f3f4f6' : '#111827'
                }}
              />
              <Legend wrapperStyle={{ color: isDarkMode ? '#f3f4f6' : '#111827' }} />
              <Bar dataKey="revenueGrowth" fill="#10b981" name="Revenue Growth %" />
              <Bar dataKey="expenseGrowth" fill="#ef4444" name="Expense Growth %" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Overspending Highlights */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-yellow-600 dark:text-yellow-500" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Where You Overspend</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">High-Spending Months</h3>
              {overspendingMonths.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">No significant overspending detected</p>
              ) : (
                <div className="space-y-2">
                  {overspendingMonths.map((month) => (
                    <div
                      key={month.month}
                      className="flex items-center justify-between p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800"
                    >
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{month.month}</span>
                      <span className="text-sm font-semibold text-yellow-700 dark:text-yellow-400">
                        ${month.expenses.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Top Overspending Categories</h3>
              {topOverspendingCategories.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">No significant overspending categories</p>
              ) : (
                <div className="space-y-2">
                  {topOverspendingCategories.map((category) => (
                    <div
                      key={category.name}
                      className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800"
                    >
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{category.name}</span>
                      <span className="text-sm font-semibold text-red-700 dark:text-red-400">
                        ${category.value.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

