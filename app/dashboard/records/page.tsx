'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { FinancialRecord } from '@/lib/types'
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns'
import { ArrowUpDown, ArrowUp, ArrowDown, Edit2, Trash2, Check, Square, X, Crown, Lock } from 'lucide-react'
import { canAddRecord, checkProStatus, FREE_PLAN_LIMITS } from '@/lib/pro-features'
import { formatCurrencyWithSymbol, getCurrency } from '@/lib/currency'
import Link from 'next/link'

const ITEMS_PER_PAGE = 10

type SortField = 'date' | 'amount' | 'title' | 'type' | 'status'
type SortDirection = 'asc' | 'desc'

export default function RecordsPage() {
  const { user } = useAuth()
  const [records, setRecords] = useState<FinancialRecord[]>([])
  const [filteredRecords, setFilteredRecords] = useState<FinancialRecord[]>([])
  const [sortedRecords, setSortedRecords] = useState<FinancialRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | 'invoice' | 'expense'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all')
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all')
  const [customDateStart, setCustomDateStart] = useState('')
  const [customDateEnd, setCustomDateEnd] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [sortField, setSortField] = useState<SortField>('date')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingData, setEditingData] = useState<Partial<FinancialRecord>>({})
  const [customers, setCustomers] = useState<Array<{ id: string; name: string }>>([])
  const [showModal, setShowModal] = useState(false)
  const [isPro, setIsPro] = useState(false)
  const [recordLimitReached, setRecordLimitReached] = useState(false)
  const [currency, setCurrency] = useState<string>('USD')
  const [formData, setFormData] = useState({
    type: 'invoice' as 'invoice' | 'expense',
    title: '',
    amount: '',
    description: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    customer_id: '' as string | null,
    status: 'pending' as 'paid' | 'pending',
  })

  useEffect(() => {
    if (user) {
      fetchRecords()
      fetchCustomers()
      checkPro()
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

  useEffect(() => {
    if (user && !isPro) {
      checkRecordLimit()
    }
  }, [records, user, isPro])

  const checkPro = async () => {
    if (!user) return
    const pro = await checkProStatus(user.id)
    setIsPro(pro)
  }

  const checkRecordLimit = async () => {
    if (!user || isPro) return
    if (records.length >= FREE_PLAN_LIMITS.MAX_RECORDS) {
      setRecordLimitReached(true)
    } else {
      setRecordLimitReached(false)
    }
  }

  useEffect(() => {
    filterRecords()
  }, [records, searchTerm, typeFilter, statusFilter, dateFilter, customDateStart, customDateEnd])

  useEffect(() => {
    sortRecords()
  }, [filteredRecords, sortField, sortDirection])

  const fetchCustomers = async () => {
    if (!user) return

    const { data } = await supabase
      .from('customers')
      .select('id, name')
      .eq('user_id', user.id)
      .order('name', { ascending: true })

    if (data) {
      setCustomers(data)
    }
  }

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

  const filterRecords = () => {
    let filtered = records

    // Type filter
    if (typeFilter !== 'all') {
      filtered = filtered.filter((r) => r.type === typeFilter)
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter((r) => (r.status || 'pending') === statusFilter)
    }

    // Date filter
    if (dateFilter === 'today') {
      const today = format(new Date(), 'yyyy-MM-dd')
      filtered = filtered.filter((r) => r.date === today)
    } else if (dateFilter === 'week') {
      const weekAgo = format(subMonths(new Date(), 0), 'yyyy-MM-dd')
      filtered = filtered.filter((r) => r.date >= weekAgo)
    } else if (dateFilter === 'month') {
      const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
      const monthEnd = format(endOfMonth(new Date()), 'yyyy-MM-dd')
      filtered = filtered.filter((r) => r.date >= monthStart && r.date <= monthEnd)
    } else if (dateFilter === 'custom' && customDateStart && customDateEnd) {
      filtered = filtered.filter((r) => r.date >= customDateStart && r.date <= customDateEnd)
    }

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (r) =>
          r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          r.description?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    setFilteredRecords(filtered)
    setCurrentPage(1)
  }

  const sortRecords = () => {
    const sorted = [...filteredRecords].sort((a, b) => {
      let aValue: any
      let bValue: any

      switch (sortField) {
        case 'date':
          aValue = new Date(a.date).getTime()
          bValue = new Date(b.date).getTime()
          break
        case 'amount':
          aValue = a.amount
          bValue = b.amount
          break
        case 'title':
          aValue = a.title.toLowerCase()
          bValue = b.title.toLowerCase()
          break
        case 'type':
          aValue = a.type
          bValue = b.type
          break
        case 'status':
          aValue = a.status || 'pending'
          bValue = b.status || 'pending'
          break
        default:
          return 0
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1
      return 0
    })

    setSortedRecords(sorted)
  }

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedRecords.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(paginatedRecords.map((r) => r.id)))
    }
  }

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return
    if (!confirm(`Are you sure you want to delete ${selectedIds.size} record(s)?`)) return

    try {
      const { error } = await supabase
        .from('financial_records')
        .delete()
        .in('id', Array.from(selectedIds))

      if (error) throw error

      await fetchRecords()
      setSelectedIds(new Set())
    } catch (error) {
      console.error('Error deleting records:', error)
      alert('Error deleting records. Please try again.')
    }
  }

  const startInlineEdit = (record: FinancialRecord) => {
    setEditingId(record.id)
    setEditingData({
      title: record.title,
      amount: record.amount,
      description: record.description,
      date: record.date,
      status: record.status || 'pending',
      customer_id: record.customer_id,
    })
  }

  const cancelInlineEdit = () => {
    setEditingId(null)
    setEditingData({})
  }

  const saveInlineEdit = async (id: string) => {
    if (!user) return

    try {
      const { error } = await supabase
        .from('financial_records')
        .update({
          ...editingData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)

      if (error) throw error

      await fetchRecords()
      setEditingId(null)
      setEditingData({})
    } catch (error) {
      console.error('Error updating record:', error)
      alert('Error updating record. Please try again.')
    }
  }

  const updateStatus = async (id: string, status: 'paid' | 'pending') => {
    try {
      const { error } = await supabase
        .from('financial_records')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id)

      if (!error) {
        await fetchRecords()
      }
    } catch (error) {
      console.error('Error updating status:', error)
    }
  }

  const paginatedRecords = sortedRecords.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )
  const totalPages = Math.ceil(sortedRecords.length / ITEMS_PER_PAGE)

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-4 h-4 text-gray-400" />
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-4 h-4 text-blue-600" />
    ) : (
      <ArrowDown className="w-4 h-4 text-blue-600" />
    )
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

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">All Records</h1>
            {!isPro && (
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {records.length} / {FREE_PLAN_LIMITS.MAX_RECORDS} records (Free Plan)
                {recordLimitReached && (
                  <span className="ml-2 text-orange-600 font-medium">
                    Limit reached! <Link href="/dashboard/pro" className="underline">Upgrade to Pro</Link> for unlimited records.
                  </span>
                )}
              </p>
            )}
            {isPro && (
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 flex items-center gap-1">
                <Crown className="w-4 h-4 text-yellow-600" />
                Pro Plan - Unlimited Records ({records.length} total)
              </p>
            )}
          </div>
          <div className="flex items-center gap-3">
            {selectedIds.size > 0 && (
              <button
                onClick={handleBulkDelete}
                className="px-3 sm:px-4 py-2 text-sm sm:text-base bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Delete Selected ({selectedIds.size})
              </button>
            )}
            <button
              onClick={async () => {
                if (!user) return
                const canAdd = await canAddRecord(user.id)
                if (!canAdd.allowed) {
                  alert(canAdd.reason)
                  return
                }
                setEditingId(null)
                setEditingData({})
                setShowModal(true)
              }}
              disabled={recordLimitReached}
              className={`px-3 sm:px-4 py-2 sm:py-2.5 text-sm sm:text-base rounded-lg font-medium transition-colors flex items-center gap-2 ${
                recordLimitReached
                  ? 'bg-gray-400 text-white cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              <span>+</span> Add Record
              {recordLimitReached && <Lock className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Advanced Filters */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 sm:mb-2">Search</label>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search records..."
                className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Type</label>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as any)}
                className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
              >
                <option value="all">All Types</option>
                <option value="invoice">Invoices</option>
                <option value="expense">Expenses</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
              >
                <option value="all">All Status</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date Range</label>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as any)}
                className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="custom">Custom Range</option>
              </select>
            </div>
            {dateFilter === 'custom' && (
              <div className="lg:col-span-2 grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Start Date</label>
                  <input
                    type="date"
                    value={customDateStart}
                    onChange={(e) => setCustomDateStart(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">End Date</label>
                  <input
                    type="date"
                    value={customDateEnd}
                    onChange={(e) => setCustomDateEnd(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Records Table */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="inline-block min-w-full align-middle">
              <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider w-12">
                  <button
                    onClick={toggleSelectAll}
                    className="p-1 hover:bg-gray-200 rounded transition-colors"
                  >
                    {selectedIds.size === paginatedRecords.length && paginatedRecords.length > 0 ? (
                      <div className="w-4 h-4 border-2 border-blue-600 bg-blue-600 rounded flex items-center justify-center">
                        <Check className="w-3 h-3 text-white" />
                      </div>
                    ) : (
                      <div className="w-4 h-4 border-2 border-gray-400 rounded"></div>
                    )}
                  </button>
                </th>
                <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                  <button
                    onClick={() => handleSort('type')}
                    className="flex items-center gap-1 hover:text-gray-900 dark:text-white transition-colors"
                  >
                    Type
                    <SortIcon field="type" />
                  </button>
                </th>
                <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                  <button
                    onClick={() => handleSort('title')}
                    className="flex items-center gap-1 hover:text-gray-900 dark:text-white transition-colors"
                  >
                    Title
                    <SortIcon field="title" />
                  </button>
                </th>
                <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                  <button
                    onClick={() => handleSort('amount')}
                    className="flex items-center gap-1 hover:text-gray-900 dark:text-white transition-colors"
                  >
                    Amount
                    <SortIcon field="amount" />
                  </button>
                </th>
                <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                  <button
                    onClick={() => handleSort('date')}
                    className="flex items-center gap-1 hover:text-gray-900 dark:text-white transition-colors"
                  >
                    Date
                    <SortIcon field="date" />
                  </button>
                </th>
                <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                  <button
                    onClick={() => handleSort('status')}
                    className="flex items-center gap-1 hover:text-gray-900 dark:text-white transition-colors"
                  >
                    Status
                    <SortIcon field="status" />
                  </button>
                </th>
                <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                    No records found
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((record) => (
                  <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                    <td className="px-3 sm:px-6 py-3 sm:py-4">
                      <button
                        onClick={() => toggleSelect(record.id)}
                        className="p-1 hover:bg-gray-200 rounded transition-colors"
                      >
                        {selectedIds.has(record.id) ? (
                          <div className="w-4 h-4 border-2 border-blue-600 bg-blue-600 rounded flex items-center justify-center">
                            <Check className="w-3 h-3 text-white" />
                          </div>
                        ) : (
                          <div className="w-4 h-4 border-2 border-gray-400 rounded"></div>
                        )}
                      </button>
                    </td>
                    <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-sm">
                      <span
                        className={`px-3 py-1 text-xs font-semibold rounded-full ${
                          record.type === 'invoice'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {record.type}
                      </span>
                    </td>
                    <td className="px-3 sm:px-6 py-3 sm:py-4">
                      {editingId === record.id ? (
                        <input
                          type="text"
                          value={editingData.title || ''}
                          onChange={(e) => setEditingData({ ...editingData, title: e.target.value })}
                          className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                          autoFocus
                        />
                      ) : (
                        <div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white">{record.title}</div>
                          {record.description && (
                            <div className="text-sm text-gray-500 dark:text-gray-400">{record.description}</div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-sm">
                      {editingId === record.id ? (
                        <input
                          type="number"
                          step="0.01"
                          value={editingData.amount || ''}
                          onChange={(e) => setEditingData({ ...editingData, amount: parseFloat(e.target.value) })}
                          className="w-24 px-2 py-1 border border-gray-300 rounded text-sm"
                        />
                      ) : (
                        <span
                          className={`text-sm font-semibold ${
                            record.type === 'invoice'
                              ? 'text-green-600'
                              : 'text-red-600'
                          }`}
                        >
                          {record.type === 'invoice' ? '+' : '-'}{formatCurrencyWithSymbol(record.amount, currency)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-sm">
                      {editingId === record.id ? (
                        <input
                          type="date"
                          value={editingData.date || ''}
                          onChange={(e) => setEditingData({ ...editingData, date: e.target.value })}
                          className="px-2 py-1 border border-gray-300 rounded text-sm"
                        />
                      ) : (
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          {format(new Date(record.date), 'MMM dd, yyyy')}
                        </span>
                      )}
                    </td>
                    <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-sm">
                      {editingId === record.id ? (
                        <select
                          value={editingData.status || 'pending'}
                          onChange={(e) => setEditingData({ ...editingData, status: e.target.value as 'paid' | 'pending' })}
                          className="px-2 py-1 border border-gray-300 rounded text-sm"
                        >
                          <option value="pending">Pending</option>
                          <option value="paid">Paid</option>
                        </select>
                      ) : (
                        <button
                          onClick={() => updateStatus(record.id, (record.status || 'pending') === 'paid' ? 'pending' : 'paid')}
                          className={`px-3 py-1 text-xs font-semibold rounded-full transition-colors ${
                            (record.status || 'pending') === 'paid'
                              ? 'bg-green-100 text-green-800 hover:bg-green-200'
                              : 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200'
                          }`}
                        >
                          {(record.status || 'pending') === 'paid' ? 'Paid' : 'Pending'}
                        </button>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      {editingId === record.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => saveInlineEdit(record.id)}
                            className="text-green-600 hover:text-green-700 font-medium"
                          >
                            Save
                          </button>
                          <button
                            onClick={cancelInlineEdit}
                            className="text-gray-600 dark:text-gray-400 hover:text-gray-700 font-medium"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => startInlineEdit(record)}
                            className="text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
                          >
                            <Edit2 className="w-4 h-4" />
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              if (confirm('Are you sure you want to delete this record?')) {
                                supabase
                                  .from('financial_records')
                                  .delete()
                                  .eq('id', record.id)
                                  .then(() => fetchRecords())
                              }
                            }}
                            className="text-red-600 hover:text-red-700 font-medium flex items-center gap-1"
                          >
                            <Trash2 className="w-4 h-4" />
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
              </div>
            </div>
          </div>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 flex flex-col sm:flex-row justify-center items-center gap-2 sm:gap-0 sm:space-x-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="w-full sm:w-auto px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-gray-700 dark:text-gray-300 text-sm"
            >
              Previous
            </button>
            <span className="text-gray-700 dark:text-gray-300 px-2 sm:px-4 text-sm text-center">
              Page {currentPage} of {totalPages} <span className="hidden sm:inline">({sortedRecords.length} total)</span>
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="w-full sm:w-auto px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-gray-700 dark:text-gray-300 text-sm"
            >
              Next
            </button>
          </div>
        )}

        {/* Add Record Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-3 sm:p-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full max-h-[95vh] sm:max-h-[90vh] overflow-y-auto p-4 sm:p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Add New Record</h2>
                <button
                  onClick={() => {
                    setShowModal(false)
                    setFormData({
                      type: 'invoice',
                      title: '',
                      amount: '',
                      description: '',
                      date: format(new Date(), 'yyyy-MM-dd'),
                      customer_id: '',
                      status: 'pending',
                    })
                  }}
                  className="text-gray-400 hover:text-gray-600 dark:text-gray-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!user) return

                  // Check if user can add record
                  const canAdd = await canAddRecord(user.id)
                  if (!canAdd.allowed) {
                    alert(canAdd.reason)
                    return
                  }

                  try {
                    const { error } = await supabase.from('financial_records').insert({
                      user_id: user.id,
                      type: formData.type,
                      title: formData.title,
                      amount: parseFloat(formData.amount),
                      description: formData.description,
                      date: formData.date,
                      customer_id: formData.customer_id || null,
                      status: formData.status,
                    })

                    if (error) throw error

                    await fetchRecords()
                    setShowModal(false)
                    setFormData({
                      type: 'invoice',
                      title: '',
                      amount: '',
                      description: '',
                      date: format(new Date(), 'yyyy-MM-dd'),
                      customer_id: '',
                      status: 'pending',
                    })
                  } catch (error) {
                    console.error('Error creating record:', error)
                    alert('Error creating record. Please try again.')
                  }
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Type *</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as 'invoice' | 'expense' })}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  >
                    <option value="invoice">Invoice</option>
                    <option value="expense">Expense</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    required
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status *</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as 'paid' | 'pending' })}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  >
                    <option value="pending">Pending</option>
                    <option value="paid">Paid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Customer (optional)</label>
                  <select
                    value={formData.customer_id || ''}
                    onChange={(e) => setFormData({ ...formData, customer_id: e.target.value || null })}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  >
                    <option value="">No Customer</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  />
                </div>
                <div className="flex justify-end space-x-4 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false)
                      setFormData({
                        type: 'invoice',
                        title: '',
                        amount: '',
                        description: '',
                        date: format(new Date(), 'yyyy-MM-dd'),
                        customer_id: '',
                        status: 'pending',
                      })
                    }}
                    className="px-6 py-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                  >
                    Create
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
