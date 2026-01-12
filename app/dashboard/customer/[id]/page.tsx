'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { Customer, FinancialRecord, CustomerActivity } from '@/lib/types'
import { format } from 'date-fns'
import {
  ArrowLeft,
  Edit,
  Download,
  FileText,
  Mail,
  Phone,
  MapPin,
  Building2,
  DollarSign,
  TrendingUp,
  Clock,
  Plus,
} from 'lucide-react'
import Link from 'next/link'

export default function CustomerDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useAuth()
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [records, setRecords] = useState<FinancialRecord[]>([])
  const [activities, setActivities] = useState<CustomerActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [balance, setBalance] = useState({ total: 0, paid: 0, outstanding: 0 })
  const [showLinkModal, setShowLinkModal] = useState(false)
  const [availableRecords, setAvailableRecords] = useState<FinancialRecord[]>([])

  useEffect(() => {
    if (user && params.id) {
      fetchCustomerData()
    }
  }, [user, params.id])

  const fetchCustomerData = async () => {
    if (!user || !params.id) return

    // Fetch customer
    const { data: customerData, error: customerError } = await supabase
      .from('customers')
      .select('*')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single()

    if (customerError || !customerData) {
      console.error('Error fetching customer:', customerError)
      router.push('/dashboard/customer')
      return
    }

    setCustomer(customerData)

    // Fetch linked records
    const { data: recordsData } = await supabase
      .from('financial_records')
      .select('*')
      .eq('customer_id', params.id)
      .order('date', { ascending: false })

    if (recordsData) {
      setRecords(recordsData)
      calculateBalance(recordsData)
    }

    // Fetch activities
    const { data: activitiesData } = await supabase
      .from('customer_activities')
      .select('*')
      .eq('customer_id', params.id)
      .order('created_at', { ascending: false })
      .limit(50)

    if (activitiesData) {
      setActivities(activitiesData)
    }

    setLoading(false)
  }

  const calculateBalance = (recordsData: FinancialRecord[]) => {
    const invoices = recordsData.filter((r) => r.type === 'invoice')
    const expenses = recordsData.filter((r) => r.type === 'expense')

    const total = invoices.reduce((sum, r) => sum + r.amount, 0)
    const paid = expenses.reduce((sum, r) => sum + r.amount, 0)
    const outstanding = total - paid

    setBalance({ total, paid, outstanding })
  }

  const fetchAvailableRecords = async () => {
    if (!user) return

    const { data } = await supabase
      .from('financial_records')
      .select('*')
      .eq('user_id', user.id)
      .is('customer_id', null)
      .order('date', { ascending: false })

    if (data) {
      setAvailableRecords(data)
    }
  }

  const linkRecord = async (recordId: string) => {
    if (!params.id) return

    const { error } = await supabase
      .from('financial_records')
      .update({ customer_id: params.id })
      .eq('id', recordId)

    if (!error) {
      await fetchCustomerData()
      setShowLinkModal(false)
    }
  }

  const unlinkRecord = async (recordId: string) => {
    const { error } = await supabase
      .from('financial_records')
      .update({ customer_id: null })
      .eq('id', recordId)

    if (!error) {
      await fetchCustomerData()
    }
  }

  const exportToCSV = () => {
    if (!customer || records.length === 0) return

    const headers = ['Date', 'Type', 'Title', 'Amount', 'Description']
    const rows = records.map((r) => [
      format(new Date(r.date), 'yyyy-MM-dd'),
      r.type,
      r.title,
      r.amount.toFixed(2),
      r.description || '',
    ])

    const csvContent = [headers, ...rows].map((row) => row.join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${customer.name}_statement_${format(new Date(), 'yyyy-MM-dd')}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const exportToPDF = () => {
    // Simple PDF export using window.print() - for a full implementation, you'd use a library like jsPDF
    window.print()
  }

  if (loading) {
    return (
      <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!customer) {
    return null
  }

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard/customer"
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{customer.name}</h1>
              <p className="text-sm text-gray-600 mt-1">Customer Profile</p>
            </div>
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
            <Link
              href={`/dashboard/customer?edit=${customer.id}`}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
            >
              <Edit className="w-4 h-4" />
              Edit
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Profile & Balance */}
          <div className="lg:col-span-1 space-y-6">
            {/* Customer Profile */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Customer Information</h2>
              <div className="space-y-3">
                {customer.email && (
                  <div className="flex items-start gap-3">
                    <Mail className="w-5 h-5 text-gray-400 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Email</p>
                      <p className="text-sm text-gray-900">{customer.email}</p>
                    </div>
                  </div>
                )}
                {customer.phone && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-5 h-5 text-gray-400 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Phone</p>
                      <p className="text-sm text-gray-900">{customer.phone}</p>
                    </div>
                  </div>
                )}
                {customer.gst && (
                  <div className="flex items-start gap-3">
                    <FileText className="w-5 h-5 text-gray-400 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">GST Number</p>
                      <p className="text-sm text-gray-900">{customer.gst}</p>
                    </div>
                  </div>
                )}
                {customer.address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Address</p>
                      <p className="text-sm text-gray-900">
                        {customer.address}
                        {customer.city && `, ${customer.city}`}
                        {customer.state && `, ${customer.state}`}
                        {customer.zip_code && ` ${customer.zip_code}`}
                        {customer.country && `, ${customer.country}`}
                      </p>
                    </div>
                  </div>
                )}
                {customer.notes && (
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <p className="text-xs text-gray-500 mb-1">Notes</p>
                    <p className="text-sm text-gray-900">{customer.notes}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Balance Card */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Balance Summary</h2>
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Total Invoiced</p>
                  <p className="text-2xl font-bold text-gray-900">${balance.total.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Total Paid</p>
                  <p className="text-2xl font-bold text-green-600">${balance.paid.toFixed(2)}</p>
                </div>
                <div className="pt-4 border-t border-gray-200">
                  <p className="text-xs text-gray-500 mb-1">Outstanding</p>
                  <p className={`text-2xl font-bold ${balance.outstanding > 0 ? 'text-red-600' : 'text-gray-900'}`}>
                    ${balance.outstanding.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Records & Activity */}
          <div className="lg:col-span-2 space-y-6">
            {/* Linked Records */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Linked Records</h2>
                <button
                  onClick={() => {
                    fetchAvailableRecords()
                    setShowLinkModal(true)
                  }}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Link Record
                </button>
              </div>
              {records.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-8">No records linked to this customer</p>
              ) : (
                <div className="space-y-2">
                  {records.map((record) => (
                    <div
                      key={record.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-1 text-xs font-semibold rounded-full ${
                              record.type === 'invoice'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {record.type}
                          </span>
                          <span className="text-sm font-medium text-gray-900">{record.title}</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          {format(new Date(record.date), 'MMM dd, yyyy')}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span
                          className={`text-sm font-semibold ${
                            record.type === 'invoice' ? 'text-green-600' : 'text-red-600'
                          }`}
                        >
                          {record.type === 'invoice' ? '+' : '-'}${record.amount.toFixed(2)}
                        </span>
                        <button
                          onClick={() => unlinkRecord(record.id)}
                          className="text-xs text-gray-500 hover:text-red-600 transition-colors"
                        >
                          Unlink
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Activity Timeline */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Activity Timeline</h2>
              {activities.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-8">No activity recorded</p>
              ) : (
                <div className="space-y-4">
                  {activities.map((activity, index) => (
                    <div key={activity.id} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                        {index < activities.length - 1 && <div className="w-0.5 h-full bg-gray-200 mt-2"></div>}
                      </div>
                      <div className="flex-1 pb-4">
                        <p className="text-sm text-gray-900">{activity.description}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {format(new Date(activity.created_at), 'MMM dd, yyyy HH:mm')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Link Record Modal */}
      {showLinkModal && (
        <LinkRecordModal
          records={availableRecords}
          onLink={linkRecord}
          onClose={() => setShowLinkModal(false)}
        />
      )}
    </div>
  )
}

function LinkRecordModal({
  records,
  onLink,
  onClose,
}: {
  records: FinancialRecord[]
  onLink: (id: string) => void
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Link Record to Customer</h2>
        {records.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-8">No unlinked records available</p>
        ) : (
          <div className="space-y-2">
            {records.map((record) => (
              <div
                key={record.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-1 text-xs font-semibold rounded-full ${
                        record.type === 'invoice'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {record.type}
                    </span>
                    <span className="text-sm font-medium text-gray-900">{record.title}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {format(new Date(record.date), 'MMM dd, yyyy')} • ${record.amount.toFixed(2)}
                  </p>
                </div>
                <button
                  onClick={() => onLink(record.id)}
                  className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Link
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

