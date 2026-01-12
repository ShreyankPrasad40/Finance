'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { FinancialRecord, Customer } from '@/lib/types'
import { formatCurrencyWithSymbol, getCurrency } from '@/lib/currency'
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear, subMonths, subYears, eachMonthOfInterval } from 'date-fns'
import { Download, FileText, Calendar, TrendingUp, TrendingDown, DollarSign, Clock } from 'lucide-react'

const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16']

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

export default function ReportsPage() {
  const { user } = useAuth()
  const [records, setRecords] = useState<FinancialRecord[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [reportType, setReportType] = useState<'profit_loss' | 'expense_category' | 'customer_revenue'>('profit_loss')
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('monthly')
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'))
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString())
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
  }, [currency])

  useEffect(() => {
    if (user) {
      fetchData()
    }
  }, [user])

  const fetchData = async () => {
    if (!user) return

    const [recordsResult, customersResult] = await Promise.all([
      supabase
        .from('financial_records')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false }),
      supabase
        .from('customers')
        .select('*')
        .eq('user_id', user.id)
        .order('name', { ascending: true }),
    ])

    if (recordsResult.data) {
      setRecords(recordsResult.data)
    }
    if (customersResult.data) {
      setCustomers(customersResult.data)
    }
    setLoading(false)
  }

  const getFilteredRecords = () => {
    let filtered = records

    if (period === 'monthly') {
      const monthStart = startOfMonth(new Date(`${selectedMonth}-01`))
      const monthEnd = endOfMonth(monthStart)
      filtered = filtered.filter((r) => {
        const recordDate = new Date(r.date)
        return recordDate >= monthStart && recordDate <= monthEnd
      })
    } else {
      const yearStart = startOfYear(new Date(parseInt(selectedYear), 0, 1))
      const yearEnd = endOfYear(yearStart)
      filtered = filtered.filter((r) => {
        const recordDate = new Date(r.date)
        return recordDate >= yearStart && recordDate <= yearEnd
      })
    }

    return filtered
  }

  const generateProfitLossReport = () => {
    const filtered = getFilteredRecords()
    const revenue = filtered.filter((r) => r.type === 'invoice').reduce((sum, r) => sum + r.amount, 0)
    const expenses = filtered.filter((r) => r.type === 'expense').reduce((sum, r) => sum + r.amount, 0)
    const netProfit = revenue - expenses

    const monthlyData = period === 'monthly' 
      ? [{
          period: format(new Date(`${selectedMonth}-01`), 'MMM yyyy'),
          revenue,
          expenses,
          profit: netProfit,
        }]
      : eachMonthOfInterval({
          start: startOfYear(new Date(parseInt(selectedYear), 0, 1)),
          end: endOfYear(new Date(parseInt(selectedYear), 0, 1)),
        }).map((month) => {
          const monthStart = startOfMonth(month)
          const monthEnd = endOfMonth(month)
          const monthRecords = filtered.filter((r) => {
            const recordDate = new Date(r.date)
            return recordDate >= monthStart && recordDate <= monthEnd
          })
          return {
            period: format(month, 'MMM yyyy'),
            revenue: monthRecords.filter((r) => r.type === 'invoice').reduce((sum, r) => sum + r.amount, 0),
            expenses: monthRecords.filter((r) => r.type === 'expense').reduce((sum, r) => sum + r.amount, 0),
            profit: 0,
          }
        }).map((item) => ({ ...item, profit: item.revenue - item.expenses }))

    return { summary: { revenue, expenses, netProfit }, monthlyData }
  }

  const generateExpenseCategoryReport = () => {
    const filtered = getFilteredRecords()
    const expenses = filtered.filter((r) => r.type === 'expense')

    const categoryData = EXPENSE_CATEGORIES.map((category) => {
      const categoryExpenses = expenses.filter((e) => getCategory(e) === category)
      const total = categoryExpenses.reduce((sum, e) => sum + e.amount, 0)
      return {
        name: category,
        value: total,
        count: categoryExpenses.length,
      }
    }).filter((item) => item.value > 0)

    return categoryData
  }

  const generateCustomerRevenueReport = () => {
    const filtered = getFilteredRecords()
    const invoices = filtered.filter((r) => r.type === 'invoice' && r.customer_id)

    const customerData = customers.map((customer) => {
      const customerInvoices = invoices.filter((i) => i.customer_id === customer.id)
      const revenue = customerInvoices.reduce((sum, i) => sum + i.amount, 0)
      return {
        name: customer.name,
        revenue,
        count: customerInvoices.length,
      }
    }).filter((item) => item.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue)

    return customerData
  }

  const exportToCSV = () => {
    let csvContent = ''
    let filename = ''

    if (reportType === 'profit_loss') {
      const report = generateProfitLossReport()
      filename = `profit_loss_${period}_${selectedMonth || selectedYear}.csv`
      csvContent = 'Period,Revenue,Expenses,Net Profit\n'
      report.monthlyData.forEach((item) => {
        csvContent += `${item.period},${item.revenue},${item.expenses},${item.profit}\n`
      })
    } else if (reportType === 'expense_category') {
      const data = generateExpenseCategoryReport()
      filename = `expense_category_${period}_${selectedMonth || selectedYear}.csv`
      csvContent = 'Category,Amount,Transactions\n'
      data.forEach((item) => {
        csvContent += `${item.name},${item.value},${item.count}\n`
      })
    } else if (reportType === 'customer_revenue') {
      const data = generateCustomerRevenueReport()
      filename = `customer_revenue_${period}_${selectedMonth || selectedYear}.csv`
      csvContent = 'Customer,Revenue,Invoices\n'
      data.forEach((item) => {
        csvContent += `${item.name},${item.revenue},${item.count}\n`
      })
    }

    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const exportToPDF = () => {
    // Simple PDF export using window.print() - for full implementation, use jsPDF
    window.print()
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

  const profitLossReport = generateProfitLossReport()
  const expenseCategoryData = generateExpenseCategoryReport()
  const customerRevenueData = generateCustomerRevenueReport()

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Reports</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Generate and export financial reports</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={exportToCSV}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button
              onClick={exportToPDF}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors"
            >
              <FileText className="w-4 h-4" />
              Export PDF
            </button>
          </div>
        </div>

        {/* Report Type Selector */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Report Type</label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as any)}
                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
              >
                <option value="profit_loss">Profit & Loss</option>
                <option value="expense_category">Expense by Category</option>
                <option value="customer_revenue">Customer Revenue</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Period</label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as 'monthly' | 'yearly')}
                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                {period === 'monthly' ? 'Month' : 'Year'}
              </label>
              {period === 'monthly' ? (
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              ) : (
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
                >
                  {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map((year) => (
                    <option key={year} value={year.toString()}>
                      {year}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>

        {/* Report Content */}
        <div className="space-y-6">
          {reportType === 'profit_loss' && (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-gray-600 dark:text-gray-400">Total Revenue</p>
                    <TrendingUp className="w-5 h-5 text-green-600" />
                  </div>
                  <p className="text-3xl font-bold text-gray-900 dark:text-white">
                    {formatCurrencyWithSymbol(profitLossReport.summary.revenue, currency)}
                  </p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-gray-600 dark:text-gray-400">Total Expenses</p>
                    <TrendingDown className="w-5 h-5 text-red-600" />
                  </div>
                  <p className="text-3xl font-bold text-gray-900 dark:text-white">
                    {formatCurrencyWithSymbol(profitLossReport.summary.expenses, currency)}
                  </p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-gray-600 dark:text-gray-400">Net Profit</p>
                    <DollarSign className={`w-5 h-5 ${profitLossReport.summary.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`} />
                  </div>
                  <p className={`text-3xl font-bold ${profitLossReport.summary.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrencyWithSymbol(profitLossReport.summary.netProfit, currency)}
                  </p>
                </div>
              </div>

              {/* Chart */}
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Profit & Loss Trend</h2>
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={profitLossReport.monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#374151' : '#f0f0f0'} />
                    <XAxis dataKey="period" tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }} />
                    <YAxis tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }} />
                    <Tooltip
                      formatter={(value: number) => formatCurrencyWithSymbol(value, currency)}
                      contentStyle={{
                        backgroundColor: isDarkMode ? '#1f2937' : 'white',
                        border: isDarkMode ? '1px solid #4b5563' : '1px solid #e5e7eb',
                        borderRadius: '8px',
                        color: isDarkMode ? '#f3f4f6' : '#111827'
                      }}
                    />
                    <Legend wrapperStyle={{ color: isDarkMode ? '#f3f4f6' : '#111827' }} />
                    <Bar dataKey="revenue" fill="#10b981" name="Revenue" />
                    <Bar dataKey="expenses" fill="#ef4444" name="Expenses" />
                    <Bar dataKey="profit" fill="#3b82f6" name="Net Profit" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}

          {reportType === 'expense_category' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Expense by Category</h2>
                {expenseCategoryData.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">No expense data available</p>
                ) : (
                  <ResponsiveContainer width="100%" height={350}>
                    <PieChart>
                      <Pie
                        data={expenseCategoryData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={100}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {expenseCategoryData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number) => `$${value.toFixed(2)}`}
                        contentStyle={{ 
                          backgroundColor: isDarkMode ? '#1f2937' : 'white',
                          border: isDarkMode ? '1px solid #4b5563' : '1px solid #e5e7eb',
                          borderRadius: '8px',
                          color: isDarkMode ? '#f3f4f6' : '#111827'
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Category Breakdown</h2>
                {expenseCategoryData.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">No expense data available</p>
                ) : (
                  <div className="space-y-3">
                    {expenseCategoryData
                      .sort((a, b) => b.value - a.value)
                      .map((category, index) => (
                        <div key={category.name} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center gap-3">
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
          )}

          {reportType === 'customer_revenue' && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Customer Revenue</h2>
              {customerRevenueData.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">No customer revenue data available</p>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart data={customerRevenueData.slice(0, 10)}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#374151' : '#f0f0f0'} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }} angle={-45} textAnchor="end" height={100} />
                      <YAxis tick={{ fontSize: 12, fill: isDarkMode ? '#9ca3af' : '#6b7280' }} />
                      <Tooltip
                        formatter={(value: number) => formatCurrencyWithSymbol(value, currency)}
                        contentStyle={{
                          backgroundColor: isDarkMode ? '#1f2937' : 'white',
                          border: isDarkMode ? '1px solid #4b5563' : '1px solid #e5e7eb',
                          borderRadius: '8px',
                          color: isDarkMode ? '#f3f4f6' : '#111827'
                        }}
                      />
                      <Legend wrapperStyle={{ color: isDarkMode ? '#f3f4f6' : '#111827' }} />
                      <Bar dataKey="revenue" fill="#3b82f6" name="Revenue" />
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="mt-6 space-y-2">
                    {customerRevenueData.map((customer) => (
                      <div
                        key={customer.name}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-medium text-gray-900 dark:text-white">{customer.name}</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">({customer.count} invoices)</span>
                        </div>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white">
                          ${customer.revenue.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Scheduled Reports */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Scheduled Reports</h2>
              </div>
              <button className="px-4 py-2 text-sm bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg font-medium transition-colors">
                + Schedule Report
              </button>
            </div>
            <div className="space-y-3">
              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Monthly Profit & Loss Report</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Sent on the 1st of every month</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded-full">
                      Active
                    </span>
                    <button className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:text-white">Edit</button>
                  </div>
                </div>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Yearly Expense Report</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Sent on January 1st</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded-full">
                      Active
                    </span>
                    <button className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:text-white">Edit</button>
                  </div>
                </div>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Weekly Customer Revenue</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Sent every Monday</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-700 rounded-full">
                      Paused
                    </span>
                    <button className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:text-white">Edit</button>
                  </div>
                </div>
              </div>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-4 italic">
              * Scheduled reports feature is currently mocked. Full implementation would require backend scheduling.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

