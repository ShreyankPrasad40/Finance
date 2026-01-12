'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { Notification } from '@/lib/types'
import { format, isPast, isToday, addDays, parseISO } from 'date-fns'
import { Mail, MailOpen, CheckCircle2, AlertCircle, Clock, Filter, CheckCheck } from 'lucide-react'

type FilterType = 'all' | 'invoice' | 'expense' | 'system'
type StatusFilter = 'all' | 'unread' | 'read'

export default function InboxPage() {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [filteredNotifications, setFilteredNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [categoryFilter, setCategoryFilter] = useState<FilterType>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (user) {
      fetchNotifications()
   
      try {
        const channel = supabase
          .channel('notifications')
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'notifications',
              filter: `user_id=eq.${user.id}`,
            },
            () => {
              fetchNotifications()
            }
          )
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') {
              console.log('Subscribed to notifications channel')
            } else if (status === 'CHANNEL_ERROR') {
              console.warn('Error subscribing to notifications channel')
            }
          })

        return () => {
          supabase.removeChannel(channel)
        }
      } catch (error) {
        console.error('Error setting up notifications channel:', error)
      }
    }
  }, [user])

  useEffect(() => {
    filterNotifications()
  }, [notifications, categoryFilter, statusFilter])

  const fetchNotifications = async () => {
    if (!user) return

    try {
      // Fetch notifications
      const { data: notifData, error: notifError } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (notifError) {
        console.error('Error fetching notifications:', notifError)
        // If it's a network error, show empty state instead of crashing
        if (notifError.message?.includes('Failed to fetch') || notifError.message?.includes('Network error')) {
          console.warn('Network error when fetching notifications')
          setNotifications([])
          setLoading(false)
          return
        }
      }

      // Fetch financial records to generate invoice reminders
      const { data: recordsData, error: recordsError } = await supabase
        .from('financial_records')
        .select('*')
        .eq('user_id', user.id)
        .eq('type', 'invoice')
        .order('date', { ascending: false })

      if (recordsError) {
        console.error('Error fetching financial records:', recordsError)
        // Continue with empty records if there's an error
      }

      // Generate invoice reminders
      const reminders = generateInvoiceReminders(recordsData || [])

      // Combine notifications and reminders
      const allNotifications = [
        ...(notifData || []),
        ...reminders,
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

      setNotifications(allNotifications)
      setLoading(false)
    } catch (error: any) {
      // Handle unexpected errors
      console.error('Unexpected error fetching notifications:', error)
      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        console.warn('Network error: Unable to fetch notifications. Please check your connection.')
      }
      setNotifications([])
      setLoading(false)
    }
  }

  const generateInvoiceReminders = (invoices: any[]): Notification[] => {
    const reminders: Notification[] = []
    const today = new Date()

    invoices.forEach((invoice) => {
      const invoiceDate = parseISO(invoice.date)
      const daysDiff = Math.floor((today.getTime() - invoiceDate.getTime()) / (1000 * 60 * 60 * 24))

      // Check if invoice is overdue (more than 30 days old and not paid)
      if (daysDiff > 30) {
        reminders.push({
          id: `reminder-overdue-${invoice.id}`,
          user_id: invoice.user_id,
          type: 'invoice_reminder',
          category: 'invoice',
          title: 'Overdue Invoice',
          message: `Invoice "${invoice.title}" ($${invoice.amount.toFixed(2)}) is overdue by ${daysDiff - 30} days`,
          status: 'overdue',
          read: false,
          record_id: invoice.id,
          due_date: invoice.date,
          created_at: invoice.created_at,
        })
      }
      // Check if invoice is upcoming (within next 7 days)
      else if (daysDiff >= -7 && daysDiff < 0) {
        reminders.push({
          id: `reminder-upcoming-${invoice.id}`,
          user_id: invoice.user_id,
          type: 'invoice_reminder',
          category: 'invoice',
          title: 'Upcoming Invoice',
          message: `Invoice "${invoice.title}" ($${invoice.amount.toFixed(2)}) is due in ${Math.abs(daysDiff)} days`,
          status: 'upcoming',
          read: false,
          record_id: invoice.id,
          due_date: invoice.date,
          created_at: invoice.created_at,
        })
      }
      // Check if invoice was recently paid (within last 7 days)
      else if (daysDiff >= 0 && daysDiff <= 7) {
        reminders.push({
          id: `reminder-paid-${invoice.id}`,
          user_id: invoice.user_id,
          type: 'invoice_reminder',
          category: 'invoice',
          title: 'Paid Invoice',
          message: `Invoice "${invoice.title}" ($${invoice.amount.toFixed(2)}) was paid`,
          status: 'paid',
          read: false,
          record_id: invoice.id,
          due_date: invoice.date,
          created_at: invoice.created_at,
        })
      }
    })

    return reminders
  }

  const filterNotifications = () => {
    let filtered = notifications

    // Filter by category
    if (categoryFilter !== 'all') {
      filtered = filtered.filter((n) => n.category === categoryFilter)
    }

    // Filter by read status
    if (statusFilter === 'unread') {
      filtered = filtered.filter((n) => !n.read)
    } else if (statusFilter === 'read') {
      filtered = filtered.filter((n) => n.read)
    }

    setFilteredNotifications(filtered)
  }

  const markAsRead = async (id: string) => {
    if (!user) return

    // Check if it's a reminder (starts with 'reminder-')
    if (id.startsWith('reminder-')) {
      // For reminders, just update local state
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      )
      return
    }

    // For actual notifications in database
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('id', id)

    if (!error) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      )
    }
  }

  const markAllAsRead = async () => {
    if (!user) return

    const unreadIds = filteredNotifications
      .filter((n) => !n.read && !n.id.startsWith('reminder-'))
      .map((n) => n.id)

    if (unreadIds.length > 0) {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .in('id', unreadIds)

      if (!error) {
        setNotifications((prev) =>
          prev.map((n) => (unreadIds.includes(n.id) ? { ...n, read: true } : n))
        )
      }
    }

    // Mark reminders as read locally
    setNotifications((prev) =>
      prev.map((n) => (n.id.startsWith('reminder-') && !n.read ? { ...n, read: true } : n))
    )

    setSelectedIds(new Set())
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

  const selectAll = () => {
    const unreadIds = filteredNotifications.filter((n) => !n.read).map((n) => n.id)
    setSelectedIds(new Set(unreadIds))
  }

  const deleteNotification = async (id: string) => {
    if (!user) return

    if (id.startsWith('reminder-')) {
      // Remove reminder from local state
      setNotifications((prev) => prev.filter((n) => n.id !== id))
      return
    }

    const { error } = await supabase.from('notifications').delete().eq('id', id)

    if (!error) {
      setNotifications((prev) => prev.filter((n) => n.id !== id))
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'paid':
        return <CheckCircle2 className="w-5 h-5 text-green-600" />
      case 'overdue':
        return <AlertCircle className="w-5 h-5 text-red-600" />
      case 'upcoming':
        return <Clock className="w-5 h-5 text-yellow-600" />
      default:
        return <Mail className="w-5 h-5 text-blue-600" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-green-50 border-green-200'
      case 'overdue':
        return 'bg-red-50 border-red-200'
      case 'upcoming':
        return 'bg-yellow-50 border-yellow-200'
      default:
        return 'bg-blue-50 border-blue-200'
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length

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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Inbox</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up!'}
            </p>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
              Mark All as Read
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-6">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-500 dark:text-gray-400" />
              <span className="text-sm font-medium text-gray-700">Category:</span>
            </div>
            <div className="flex gap-2">
              {(['all', 'invoice', 'expense', 'system'] as FilterType[]).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setCategoryFilter(filter)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    categoryFilter === filter
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {filter.charAt(0).toUpperCase() + filter.slice(1)}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 ml-4">
              <span className="text-sm font-medium text-gray-700">Status:</span>
            </div>
            <div className="flex gap-2">
              {(['all', 'unread', 'read'] as StatusFilter[]).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setStatusFilter(filter)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    statusFilter === filter
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {filter.charAt(0).toUpperCase() + filter.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Notifications List */}
        <div className="space-y-3">
          {filteredNotifications.length === 0 ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-12 text-center">
              <MailOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 dark:text-gray-400 font-medium">No notifications found</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                {categoryFilter !== 'all' || statusFilter !== 'all'
                  ? 'Try adjusting your filters'
                  : 'You\'re all caught up!'}
              </p>
            </div>
          ) : (
            filteredNotifications.map((notification) => (
              <div
                key={notification.id}
                className={`bg-white rounded-xl border-2 p-4 transition-all cursor-pointer ${
                  notification.read
                    ? 'border-gray-200'
                    : `${getStatusColor(notification.status)} border-l-4`
                } hover:shadow-md`}
                onClick={() => !notification.read && markAsRead(notification.id)}
              >
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 mt-1">
                    {getStatusIcon(notification.status)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-gray-900 dark:text-white">{notification.title}</h3>
                          {!notification.read && (
                            <span className="w-2 h-2 bg-blue-600 rounded-full"></span>
                          )}
                          <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-700">
                            {notification.category}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">{notification.message}</p>
                        {notification.due_date && (
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Due: {format(parseISO(notification.due_date), 'MMM dd, yyyy')}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {format(parseISO(notification.created_at), 'MMM dd, HH:mm')}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteNotification(notification.id)
                          }}
                          className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

