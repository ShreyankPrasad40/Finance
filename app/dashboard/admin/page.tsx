'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { isAdmin, logAuditEvent } from '@/lib/admin'
import {
  UserRole,
  Category,
  AuditLog,
  TransactionApproval,
  UserAnalytics,
  FinancialRecord,
} from '@/lib/types'
import {
  Users,
  FolderTree,
  CheckCircle,
  BarChart3,
  FileText,
  Shield,
  TrendingUp,
  DollarSign,
  Clock,
  X,
  Check,
  XCircle,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  Search,
  Filter,
  Download,
  Crown,
  MessageCircle,
} from 'lucide-react'
import { format } from 'date-fns'

type TabType = 'overview' | 'users' | 'categories' | 'approvals' | 'analytics' | 'audit' | 'chat'

export default function AdminPanelPage() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [isUserAdmin, setIsUserAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [backendStats, setBackendStats] = useState<any>(null)

  // User Management
  const [users, setUsers] = useState<any[]>([])
  const [userRoles, setUserRoles] = useState<UserRole[]>([])
  const [selectedUser, setSelectedUser] = useState<any>(null)
  const [loadingUsers, setLoadingUsers] = useState(false)

  // Category Management
  const [categories, setCategories] = useState<Category[]>([])
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)

  // Transaction Approvals
  const [pendingApprovals, setPendingApprovals] = useState<any[]>([])
  const [approvalHistory, setApprovalHistory] = useState<TransactionApproval[]>([])

  // Analytics
  const [userAnalytics, setUserAnalytics] = useState<UserAnalytics[]>([])
  const [selectedUserForAnalytics, setSelectedUserForAnalytics] = useState<string | null>(null)

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [auditFilter, setAuditFilter] = useState<string>('all')

  // Live Chat
  const [chatSessions, setChatSessions] = useState<any[]>([])
  const [selectedChatSession, setSelectedChatSession] = useState<string | null>(null)
  const [chatMessages, setChatMessages] = useState<any[]>([])
  const [loadingChat, setLoadingChat] = useState(false)

  useEffect(() => {
    if (user) {
      checkAdminAccess()
    }
  }, [user])

  useEffect(() => {
    if (isUserAdmin && user) {
      fetchBackendStats()
      loadTabData(activeTab)
    }
  }, [isUserAdmin, activeTab, user])

  const checkAdminAccess = async () => {
    if (!user) return
    const admin = await isAdmin(user.id)
    setIsUserAdmin(admin)
    setLoading(false)
    if (!admin) {
      logAuditEvent(user.id, 'unauthorized_admin_access', 'admin_panel')
    }
  }

  const fetchBackendStats = async () => {
    try {
      // Get total users
      const { count: userCount } = await supabase
        .from('user_roles')
        .select('*', { count: 'exact', head: true })

      // Get pro and free users
      const { data: userRoles } = await supabase
        .from('user_roles')
        .select('plan')

      const proUsers = userRoles?.filter((r) => r.plan === 'pro').length || 0
      const freeUsers = userRoles?.filter((r) => r.plan === 'free').length || 0

      // Get total transactions
      const { count: transactionCount } = await supabase
        .from('financial_records')
        .select('*', { count: 'exact', head: true })

      // Get pending approvals
      const { count: approvalCount } = await supabase
        .from('financial_records')
        .select('*', { count: 'exact', head: true })
        .eq('approval_status', 'pending')

      // Get total revenue
      const { data: revenueData } = await supabase
        .from('financial_records')
        .select('amount, type')
        .eq('type', 'invoice')

      const totalRevenue = revenueData?.reduce((sum, r) => sum + Number(r.amount), 0) || 0

      // Get database size info (approximate)
      const { data: tablesData } = await supabase
        .from('financial_records')
        .select('id')
        .limit(1)

      setBackendStats({
        totalUsers: userCount || 0,
        proUsers,
        freeUsers,
        totalTransactions: transactionCount || 0,
        pendingApprovals: approvalCount || 0,
        totalRevenue,
        databaseHealth: 'healthy',
        activeConnections: 'N/A', // Would need Supabase API for this
      })
    } catch (error) {
      console.error('Error fetching backend stats:', error)
    }
  }

  const loadTabData = async (tab: TabType) => {
    switch (tab) {
      case 'users':
        await fetchUsers()
        break
      case 'categories':
        await fetchCategories()
        break
      case 'approvals':
        await fetchApprovals()
        break
      case 'analytics':
        await fetchUserAnalytics()
        break
      case 'audit':
        await fetchAuditLogs()
        break
      case 'chat':
        await fetchChatSessions()
        break
    }
  }

  const fetchChatSessions = async () => {
    try {
      // Get all chat messages grouped by session
      const { data: allMessages, error } = await supabase
        .from('chat_messages')
        .select('*, user_id')
        .order('created_at', { ascending: false })

      if (error) throw error

      if (allMessages) {
        // Group messages by session_id
        const sessionsMap = new Map()
        
        for (const msg of allMessages) {
          const sessionId = msg.session_id
          if (!sessionsMap.has(sessionId)) {
            sessionsMap.set(sessionId, {
              session_id: sessionId,
              user_id: msg.user_id,
              last_message: msg.message,
              last_message_time: msg.created_at,
              message_count: 0,
              unread_count: 0
            })
          }
          const session = sessionsMap.get(sessionId)
          session.message_count++
          if (!msg.is_read && msg.role === 'user') {
            session.unread_count++
          }
        }

        // Get user emails for display
        const sessions = Array.from(sessionsMap.values())
        const userIds = Array.from(new Set(sessions.map(s => s.user_id)))
        
        // Fetch user emails
        const { data: userRoles } = await supabase
          .from('user_roles')
          .select('user_id, plan, pro_plan_type')
          .in('user_id', userIds)

        const sessionsWithUsers = sessions.map(session => {
          const userRole = userRoles?.find(ur => ur.user_id === session.user_id)
          return {
            ...session,
            user_email: `User ${session.user_id.substring(0, 8)}`,
            user_plan: userRole?.plan || 'free'
          }
        })

        // Sort by last message time
        sessionsWithUsers.sort((a, b) => 
          new Date(b.last_message_time).getTime() - new Date(a.last_message_time).getTime()
        )

        setChatSessions(sessionsWithUsers)
      }
    } catch (error) {
      console.error('Error fetching chat sessions:', error)
    }
  }

  const fetchChatMessages = async (sessionId: string) => {
    setLoadingChat(true)
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true })

      if (error) throw error
      setChatMessages(data || [])

      // Mark user messages as read
      await supabase
        .from('chat_messages')
        .update({ is_read: true })
        .eq('session_id', sessionId)
        .eq('role', 'user')
        .eq('is_read', false)
    } catch (error) {
      console.error('Error fetching chat messages:', error)
    } finally {
      setLoadingChat(false)
    }
  }

  const fetchUsers = async () => {
    setLoadingUsers(true)
    try {
      console.log('Fetching users from API...')
      // Fetch users from API route (which has admin access)
      const response = await fetch('/api/admin/users')
      
      if (response.ok) {
        const data = await response.json()
        console.log('API response:', data)
        const { users: usersData, roles: rolesData } = data
        
        console.log('Users fetched from API:', usersData?.length || 0, 'users')
        console.log('Users data:', usersData)
        
        if (rolesData) {
          setUserRoles(rolesData)
        }
        
        if (usersData && Array.isArray(usersData)) {
          if (usersData.length > 0) {
            setUsers(usersData)
            console.log('Set users state with', usersData.length, 'users')
          } else {
            console.warn('API returned empty users array')
            setUsers([])
          }
        } else {
          console.error('Invalid users data format:', usersData)
          setUsers([])
        }
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error('API response error:', response.status, errorData)
        setUsers([])
      }
    } catch (error) {
      console.error('Error fetching users:', error)
      setUsers([])
    } finally {
      setLoadingUsers(false)
    }
  }

  const fetchCategories = async () => {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('name')

    if (!error && data) {
      setCategories(data)
    }
  }

  const fetchApprovals = async () => {
    const { data, error } = await supabase
      .from('financial_records')
      .select('*, customers(name)')
      .eq('requires_approval', true)
      .in('approval_status', ['pending', 'approved', 'rejected'])
      .order('created_at', { ascending: false })

    if (!error && data) {
      setPendingApprovals(data.filter((r) => r.approval_status === 'pending'))
      // Fetch approval history
      const { data: history } = await supabase
        .from('transaction_approvals')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50)

      if (history) {
        setApprovalHistory(history)
      }
    }
  }

  const fetchUserAnalytics = async () => {
    try {
      // Get all users with their transaction stats
      const { data: records } = await supabase
        .from('financial_records')
        .select('*')

      if (records) {
        // Group by user
        const userStats = new Map<string, UserAnalytics>()

        records.forEach((record) => {
          if (!userStats.has(record.user_id)) {
            userStats.set(record.user_id, {
              user_id: record.user_id,
              email: 'Unknown', // Would need to fetch from auth
              total_transactions: 0,
              total_invoices: 0,
              total_expenses: 0,
              total_revenue: 0,
              total_expenses_amount: 0,
              pending_approvals: 0,
              last_activity: record.created_at,
            })
          }

          const stats = userStats.get(record.user_id)!
          stats.total_transactions++
          if (record.type === 'invoice') {
            stats.total_invoices++
            stats.total_revenue += Number(record.amount)
          } else {
            stats.total_expenses++
            stats.total_expenses_amount += Number(record.amount)
          }
          if (record.approval_status === 'pending') {
            stats.pending_approvals++
          }
          if (new Date(record.created_at) > new Date(stats.last_activity)) {
            stats.last_activity = record.created_at
          }
        })

        setUserAnalytics(Array.from(userStats.values()))
      }
    } catch (error) {
      console.error('Error fetching user analytics:', error)
    }
  }

  const fetchAuditLogs = async () => {
    let query = supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100)

    if (auditFilter !== 'all') {
      query = query.eq('entity_type', auditFilter)
    }

    const { data, error } = await query

    if (!error && data) {
      setAuditLogs(data)
    }
  }

  const updateUserRole = async (userId: string, newRole: 'user' | 'admin' | 'moderator') => {
    if (!user) return

    try {
      // Check if role exists
      const { data: existing } = await supabase
        .from('user_roles')
        .select('id')
        .eq('user_id', userId)
        .single()

      if (existing) {
        await supabase
          .from('user_roles')
          .update({ role: newRole, updated_at: new Date().toISOString() })
          .eq('id', existing.id)
      } else {
        await supabase.from('user_roles').insert({
          user_id: userId,
          role: newRole,
          plan: 'free',
        })
      }

      await logAuditEvent(user.id, 'update_user_role', 'user_role', userId, { newRole })
      await fetchUsers()
    } catch (error) {
      console.error('Error updating user role:', error)
    }
  }

  const updateUserPlan = async (userId: string, newPlan: 'free' | 'pro', planType?: 'monthly' | 'yearly') => {
    if (!user) return

    try {
      // Check if role exists
      const { data: existing } = await supabase
        .from('user_roles')
        .select('id')
        .eq('user_id', userId)
        .single()

      const updateData: any = {
        plan: newPlan,
        updated_at: new Date().toISOString(),
      }

      if (newPlan === 'pro') {
        updateData.pro_plan_type = planType || 'monthly'
        updateData.pro_since = new Date().toISOString()
      } else {
        updateData.pro_plan_type = null
        updateData.pro_since = null
      }

      if (existing) {
        await supabase
          .from('user_roles')
          .update(updateData)
          .eq('id', existing.id)
      } else {
        await supabase.from('user_roles').insert({
          user_id: userId,
          role: 'user',
          ...updateData,
        })
      }

      // Also update user metadata for consistency
      try {
        // Note: This requires admin API access, which may not work client-side
        // In production, create a server API endpoint for this
      } catch (error) {
        console.warn('Could not update user metadata:', error)
      }

      await logAuditEvent(user.id, 'update_user_plan', 'user_role', userId, { newPlan, planType })
      await fetchUsers()
    } catch (error) {
      console.error('Error updating user plan:', error)
    }
  }

  const saveCategory = async (categoryData: Partial<Category>) => {
    if (!user) return

    try {
      if (editingCategory) {
        await supabase
          .from('categories')
          .update({
            ...categoryData,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingCategory.id)
      } else {
        await supabase.from('categories').insert({
          ...categoryData,
          created_by: user.id,
        } as any)
      }

      await logAuditEvent(user.id, editingCategory ? 'update_category' : 'create_category', 'category', editingCategory?.id)
      await fetchCategories()
      setShowCategoryModal(false)
      setEditingCategory(null)
    } catch (error) {
      console.error('Error saving category:', error)
    }
  }

  const deleteCategory = async (categoryId: string) => {
    if (!user) return

    try {
      await supabase.from('categories').delete().eq('id', categoryId)
      await logAuditEvent(user.id, 'delete_category', 'category', categoryId)
      await fetchCategories()
    } catch (error) {
      console.error('Error deleting category:', error)
    }
  }

  const approveTransaction = async (transactionId: string, approved: boolean, reason?: string) => {
    if (!user) return

    try {
      await supabase
        .from('financial_records')
        .update({
          approval_status: approved ? 'approved' : 'rejected',
          approved_by: approved ? user.id : null,
          approved_at: approved ? new Date().toISOString() : null,
          rejection_reason: approved ? null : reason,
        })
        .eq('id', transactionId)

      // Create approval record
      const { data: transaction } = await supabase
        .from('financial_records')
        .select('user_id')
        .eq('id', transactionId)
        .single()

      if (transaction) {
        await supabase.from('transaction_approvals').insert({
          transaction_id: transactionId,
          requested_by: transaction.user_id,
          approved_by: user.id,
          status: approved ? 'approved' : 'rejected',
          comments: reason,
        })
      }

      await logAuditEvent(user.id, approved ? 'approve_transaction' : 'reject_transaction', 'financial_record', transactionId)
      await fetchApprovals()
    } catch (error) {
      console.error('Error approving transaction:', error)
    }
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

  if (!isUserAdmin) {
    return (
      <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
          <p className="text-gray-600">You don't have permission to access the admin panel.</p>
        </div>
      </div>
    )
  }

  const tabs = [
    { id: 'overview' as TabType, name: 'Overview', icon: BarChart3 },
    { id: 'users' as TabType, name: 'User Management', icon: Users },
    { id: 'categories' as TabType, name: 'Categories', icon: FolderTree },
    { id: 'approvals' as TabType, name: 'Approvals', icon: CheckCircle },
    { id: 'analytics' as TabType, name: 'Analytics', icon: TrendingUp },
    { id: 'audit' as TabType, name: 'Audit Logs', icon: FileText },
    { id: 'chat' as TabType, name: 'Live Chat', icon: MessageCircle },
  ]

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-2">Admin Panel</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage users, categories, approvals, and view system analytics</p>
        </div>

        {/* Tabs */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 mb-6">
          <div className="flex border-b border-gray-200 dark:border-gray-700">
            {tabs.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3 sm:px-6 py-3 sm:py-4 text-sm sm:text-base font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {tab.name}
                </button>
              )
            })}
          </div>
        </div>

        {/* Tab Content */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          {activeTab === 'overview' && <OverviewTab stats={backendStats} />}
          {activeTab === 'users' && (
            <UsersTab
              users={users}
              userRoles={userRoles}
              onUpdateRole={updateUserRole}
              onUpdatePlan={updateUserPlan}
              onSelectUser={setSelectedUser}
              loading={loadingUsers}
              onRefresh={fetchUsers}
            />
          )}
          {activeTab === 'categories' && (
            <CategoriesTab
              categories={categories}
              onEdit={(cat) => {
                setEditingCategory(cat)
                setShowCategoryModal(true)
              }}
              onDelete={deleteCategory}
              onAdd={() => {
                setEditingCategory(null)
                setShowCategoryModal(true)
              }}
            />
          )}
          {activeTab === 'approvals' && (
            <ApprovalsTab
              pendingApprovals={pendingApprovals}
              approvalHistory={approvalHistory}
              onApprove={approveTransaction}
            />
          )}
          {activeTab === 'analytics' && (
            <AnalyticsTab
              userAnalytics={userAnalytics}
              selectedUser={selectedUserForAnalytics}
              onSelectUser={setSelectedUserForAnalytics}
            />
          )}
          {activeTab === 'audit' && (
            <AuditTab
              logs={auditLogs}
              filter={auditFilter}
              onFilterChange={setAuditFilter}
              onRefresh={fetchAuditLogs}
            />
          )}

          {activeTab === 'chat' && (
            <div>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-900">Live Chat Messages</h2>
                <button
                  onClick={() => fetchChatSessions()}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  Refresh
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Chat Sessions List */}
                <div className="lg:col-span-1">
                  <div className="bg-white rounded-xl border border-gray-200 p-4">
                    <h3 className="font-semibold text-gray-900 mb-4">Chat Sessions</h3>
                    <div className="space-y-2 max-h-[600px] overflow-y-auto">
                      {chatSessions.length === 0 ? (
                        <div className="text-center py-8 text-gray-500">
                          <MessageCircle className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                          <p>No chat sessions yet</p>
                        </div>
                      ) : (
                        chatSessions.map((session) => (
                          <button
                            key={session.session_id}
                            onClick={() => {
                              setSelectedChatSession(session.session_id)
                              fetchChatMessages(session.session_id)
                            }}
                            className={`w-full text-left p-3 rounded-lg border transition-colors ${
                              selectedChatSession === session.session_id
                                ? 'border-blue-600 bg-blue-50'
                                : 'border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            <div className="flex items-start justify-between mb-1">
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-gray-900 truncate">
                                  {session.user_email}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {format(new Date(session.last_message_time), 'MMM dd, HH:mm')}
                                </p>
                              </div>
                              {session.unread_count > 0 && (
                                <span className="ml-2 flex-shrink-0 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                                  {session.unread_count}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-600 truncate mt-1">
                              {session.last_message}
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                                {session.message_count} messages
                              </span>
                              <span className={`text-xs px-2 py-0.5 rounded ${
                                session.user_plan === 'pro' 
                                  ? 'bg-blue-100 text-blue-600' 
                                  : 'bg-gray-100 text-gray-600'
                              }`}>
                                {session.user_plan}
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Chat Messages */}
                <div className="lg:col-span-2">
                  <div className="bg-white rounded-xl border border-gray-200 p-4">
                    {selectedChatSession ? (
                      <>
                        <div className="flex items-center justify-between mb-4 pb-4 border-b border-gray-200">
                          <div>
                            <h3 className="font-semibold text-gray-900">Chat Conversation</h3>
                            <p className="text-xs text-gray-500 mt-1">
                              Session: {selectedChatSession.substring(0, 8)}...
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              setSelectedChatSession(null)
                              setChatMessages([])
                            }}
                            className="text-gray-400 hover:text-gray-600"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                        {loadingChat ? (
                          <div className="text-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                            <p className="mt-4 text-gray-600">Loading messages...</p>
                          </div>
                        ) : (
                          <div className="space-y-4 max-h-[600px] overflow-y-auto">
                            {chatMessages.length === 0 ? (
                              <div className="text-center py-8 text-gray-500">
                                <p>No messages in this session</p>
                              </div>
                            ) : (
                              chatMessages.map((msg) => (
                                <div
                                  key={msg.id}
                                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                >
                                  <div className={`max-w-[80%] rounded-lg p-3 ${
                                    msg.role === 'user'
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-gray-100 text-gray-900'
                                  }`}>
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="text-xs font-semibold">
                                        {msg.role === 'user' ? 'User' : 'Support'}
                                      </span>
                                      {!msg.is_read && msg.role === 'user' && (
                                        <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                                      )}
                                    </div>
                                    <p className="text-sm">{msg.message}</p>
                                    <p className={`text-xs mt-1 ${
                                      msg.role === 'user' ? 'text-blue-100' : 'text-gray-500'
                                    }`}>
                                      {format(new Date(msg.created_at), 'MMM dd, HH:mm')}
                                    </p>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-center py-12 text-gray-500">
                        <MessageCircle className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                        <p className="text-lg font-medium mb-2">Select a chat session</p>
                        <p className="text-sm">Choose a conversation from the list to view messages</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Category Modal */}
      {showCategoryModal && (
        <CategoryModal
          category={editingCategory}
          onSave={saveCategory}
          onClose={() => {
            setShowCategoryModal(false)
            setEditingCategory(null)
          }}
        />
      )}
    </div>
  )
}

// Overview Tab Component
function OverviewTab({ stats }: { stats: any }) {
  if (!stats) {
    return <div className="text-center py-8 text-gray-500">Loading backend statistics...</div>
  }

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-900 mb-6">Backend Strength & System Overview</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-blue-900">Total Users</h3>
            <Users className="w-5 h-5 text-blue-600" />
          </div>
          <p className="text-3xl font-bold text-blue-900">{stats.totalUsers}</p>
        </div>
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-yellow-900">Pro Users</h3>
            <Crown className="w-5 h-5 text-yellow-600" />
          </div>
          <p className="text-3xl font-bold text-yellow-900">{stats.proUsers || 0}</p>
          <p className="text-xs text-yellow-700 mt-1">
            {stats.totalUsers > 0
              ? `${Math.round(((stats.proUsers || 0) / stats.totalUsers) * 100)}% of total`
              : '0%'}
          </p>
        </div>
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-900">Free Users</h3>
            <Users className="w-5 h-5 text-gray-600" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{stats.freeUsers || 0}</p>
          <p className="text-xs text-gray-700 mt-1">
            {stats.totalUsers > 0
              ? `${Math.round(((stats.freeUsers || 0) / stats.totalUsers) * 100)}% of total`
              : '0%'}
          </p>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-green-900">Total Transactions</h3>
            <DollarSign className="w-5 h-5 text-green-600" />
          </div>
          <p className="text-3xl font-bold text-green-900">{stats.totalTransactions}</p>
        </div>
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-orange-900">Pending Approvals</h3>
            <Clock className="w-5 h-5 text-orange-600" />
          </div>
          <p className="text-3xl font-bold text-orange-900">{stats.pendingApprovals}</p>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-purple-900">Total Revenue</h3>
            <TrendingUp className="w-5 h-5 text-purple-600" />
          </div>
          <p className="text-3xl font-bold text-purple-900">${stats.totalRevenue.toLocaleString()}</p>
        </div>
        <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-indigo-900">Database Health</h3>
            <CheckCircle className="w-5 h-5 text-indigo-600" />
          </div>
          <p className="text-3xl font-bold text-indigo-900 capitalize">{stats.databaseHealth}</p>
        </div>
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-900">Active Connections</h3>
            <BarChart3 className="w-5 h-5 text-gray-600" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{stats.activeConnections}</p>
        </div>
      </div>
    </div>
  )
}

// Users Tab Component
function UsersTab({
  users,
  userRoles,
  onUpdateRole,
  onSelectUser,
  onUpdatePlan,
  loading,
  onRefresh,
}: {
  users: any[]
  userRoles: UserRole[]
  onUpdateRole: (userId: string, role: 'user' | 'admin' | 'moderator') => void
  onSelectUser: (user: any) => void
  onUpdatePlan?: (userId: string, plan: 'free' | 'pro', planType?: 'monthly' | 'yearly') => void
  loading?: boolean
  onRefresh?: () => void
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [planFilter, setPlanFilter] = useState<'all' | 'free' | 'pro'>('all')
  
  console.log('UsersTab rendered with', users.length, 'users')
  console.log('Users data:', users)

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.id.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesPlan = planFilter === 'all' || user.plan === planFilter
    return matchesSearch && matchesPlan
  })

  const proUsers = users.filter((u) => u.plan === 'pro').length
  const freeUsers = users.filter((u) => u.plan === 'free').length

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">User Management</h2>
          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">Total Users:</span>
              <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-sm font-medium">
                {users.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">Free:</span>
              <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-sm font-medium">
                {freeUsers}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-yellow-600" />
              <span className="text-sm text-gray-600">Pro:</span>
              <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-sm font-medium">
                {proUsers}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onRefresh && (
            <button
              onClick={() => {
                console.log('Manual refresh triggered')
                onRefresh()
              }}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value as any)}
            className="px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          >
            <option value="all">All Plans</option>
            <option value="free">Free Plan</option>
            <option value="pro">Pro Plan</option>
          </select>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading users...</p>
        </div>
      ) : users.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg border border-gray-200">
          <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Users Found</h3>
          <p className="text-gray-600 mb-4">No users are currently registered in the system.</p>
          {onRefresh && (
            <button
              onClick={() => {
                console.log('Refresh from empty state')
                onRefresh()
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              Refresh Users
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">User</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Plan</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredUsers.map((user) => (
              <tr key={user.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                      <Users className="w-4 h-4 text-blue-600" />
                    </div>
                    <div>
                      <span className="text-sm font-medium text-gray-900 block">
                        {user.name || user.email?.split('@')[0] || 'User'}
                      </span>
                      {user.email && user.email !== 'Loading...' && user.email !== 'Unable to load' && (
                        <span className="text-xs text-gray-500">{user.email}</span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-gray-600">
                  {user.email && user.email !== 'Loading...' && user.email !== 'Unable to load' ? user.email : 'N/A'}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={user.role || 'user'}
                    onChange={(e) => onUpdateRole(user.id, e.target.value as any)}
                    className="px-3 py-1 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="user">User</option>
                    <option value="moderator">Moderator</option>
                    <option value="admin">Admin</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {user.plan === 'pro' ? (
                      <>
                        <Crown className="w-4 h-4 text-yellow-600" />
                        <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-xs font-medium">
                          Pro
                        </span>
                        {user.pro_plan_type && (
                          <span className="text-xs text-gray-500 capitalize">
                            ({user.pro_plan_type})
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                        Free
                      </span>
                    )}
                    {onUpdatePlan && (
                      <select
                        value={user.plan || 'free'}
                        onChange={(e) => {
                          const newPlan = e.target.value as 'free' | 'pro'
                          if (newPlan === 'pro') {
                            const planType = prompt('Enter plan type (monthly/yearly):', user.pro_plan_type || 'monthly')
                            if (planType === 'monthly' || planType === 'yearly') {
                              onUpdatePlan(user.id, newPlan, planType)
                            }
                          } else {
                            onUpdatePlan(user.id, newPlan)
                          }
                        }}
                        className="ml-2 px-2 py-1 border border-gray-300 rounded text-xs focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="free">Free</option>
                        <option value="pro">Pro</option>
                      </select>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => onSelectUser(user)}
                    className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                  >
                    View Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </div>
  )
}

// Categories Tab Component
function CategoriesTab({
  categories,
  onEdit,
  onDelete,
  onAdd,
}: {
  categories: Category[]
  onEdit: (category: Category) => void
  onDelete: (id: string) => void
  onAdd: () => void
}) {
  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-gray-900">Category Management</h2>
        <button
          onClick={onAdd}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((category) => (
          <div
            key={category.id}
            className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center gap-2">
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: category.color + '20' }}
                >
                  <span style={{ color: category.color }} className="font-bold">
                    {category.name[0]}
                  </span>
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{category.name}</h3>
                  <p className="text-xs text-gray-500 capitalize">{category.type}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onEdit(category)}
                  className="p-1 text-gray-400 hover:text-blue-600"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDelete(category.id)}
                  className="p-1 text-gray-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            {category.description && (
              <p className="text-sm text-gray-600 mt-2">{category.description}</p>
            )}
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`px-2 py-1 text-xs rounded-full ${
                  category.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                }`}
              >
                {category.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// Approvals Tab Component
function ApprovalsTab({
  pendingApprovals,
  approvalHistory,
  onApprove,
}: {
  pendingApprovals: any[]
  approvalHistory: TransactionApproval[]
  onApprove: (id: string, approved: boolean, reason?: string) => void
}) {
  const [rejectionReason, setRejectionReason] = useState<{ [key: string]: string }>({})

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-900 mb-6">Transaction Approvals</h2>

      <div className="mb-8">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Pending Approvals ({pendingApprovals.length})</h3>
        <div className="space-y-4">
          {pendingApprovals.map((approval) => (
            <div
              key={approval.id}
              className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="font-semibold text-gray-900">{approval.title}</h4>
                    <span className="px-2 py-1 text-xs rounded-full bg-yellow-100 text-yellow-800">
                      {approval.type}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">{approval.description}</p>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span>Amount: ${Number(approval.amount).toLocaleString()}</span>
                    <span>Date: {format(new Date(approval.date), 'MMM dd, yyyy')}</span>
                  </div>
                  <div className="mt-3">
                    <input
                      type="text"
                      placeholder="Rejection reason (if rejecting)..."
                      value={rejectionReason[approval.id] || ''}
                      onChange={(e) =>
                        setRejectionReason({ ...rejectionReason, [approval.id]: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-2"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-4">
                  <button
                    onClick={() => onApprove(approval.id, true)}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    Approve
                  </button>
                  <button
                    onClick={() => onApprove(approval.id, false, rejectionReason[approval.id])}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    <X className="w-4 h-4" />
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
          {pendingApprovals.length === 0 && (
            <div className="text-center py-8 text-gray-500">No pending approvals</div>
          )}
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Approval History</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Transaction</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Comments</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {approvalHistory.map((history) => (
                <tr key={history.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm text-gray-900">{history.transaction_id.substring(0, 8)}...</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-1 text-xs rounded-full ${
                        history.status === 'approved'
                          ? 'bg-green-100 text-green-800'
                          : history.status === 'rejected'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}
                    >
                      {history.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {format(new Date(history.created_at), 'MMM dd, yyyy HH:mm')}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">{history.comments || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// Analytics Tab Component
function AnalyticsTab({
  userAnalytics,
  selectedUser,
  onSelectUser,
}: {
  userAnalytics: UserAnalytics[]
  selectedUser: string | null
  onSelectUser: (userId: string | null) => void
}) {
  return (
    <div>
      <h2 className="text-xl font-bold text-gray-900 mb-6">User Analytics</h2>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">User ID</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Transactions</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Invoices</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Expenses</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Revenue</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Pending</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Last Activity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {userAnalytics.map((analytics) => (
              <tr
                key={analytics.user_id}
                className={`hover:bg-gray-50 cursor-pointer ${selectedUser === analytics.user_id ? 'bg-blue-50' : ''}`}
                onClick={() => onSelectUser(selectedUser === analytics.user_id ? null : analytics.user_id)}
              >
                <td className="px-4 py-3 text-sm font-medium text-gray-900">
                  {analytics.user_id.substring(0, 8)}...
                </td>
                <td className="px-4 py-3 text-sm text-gray-600">{analytics.total_transactions}</td>
                <td className="px-4 py-3 text-sm text-gray-600">{analytics.total_invoices}</td>
                <td className="px-4 py-3 text-sm text-gray-600">{analytics.total_expenses}</td>
                <td className="px-4 py-3 text-sm font-semibold text-green-600">
                  ${analytics.total_revenue.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600">{analytics.pending_approvals}</td>
                <td className="px-4 py-3 text-sm text-gray-600">
                  {format(new Date(analytics.last_activity), 'MMM dd, yyyy')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// Audit Tab Component
function AuditTab({
  logs,
  filter,
  onFilterChange,
  onRefresh,
}: {
  logs: AuditLog[]
  filter: string
  onFilterChange: (filter: string) => void
  onRefresh: () => void
}) {
  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-gray-900">Audit Logs</h2>
        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => onFilterChange(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Actions</option>
            <option value="user_role">User Roles</option>
            <option value="category">Categories</option>
            <option value="financial_record">Transactions</option>
            <option value="admin_panel">Admin Panel</option>
          </select>
          <button
            onClick={onRefresh}
            className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {logs.map((log) => (
          <div
            key={log.id}
            className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-gray-900">{log.action}</span>
                  <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">
                    {log.entity_type}
                  </span>
                </div>
                <p className="text-sm text-gray-600 mb-2">
                  User: {log.user_id?.substring(0, 8) || 'System'}...
                </p>
                {log.details && (
                  <pre className="text-xs text-gray-500 bg-gray-50 p-2 rounded overflow-x-auto">
                    {JSON.stringify(log.details, null, 2)}
                  </pre>
                )}
              </div>
              <div className="text-sm text-gray-500 ml-4">
                {format(new Date(log.created_at), 'MMM dd, yyyy HH:mm')}
              </div>
            </div>
          </div>
        ))}
        {logs.length === 0 && <div className="text-center py-8 text-gray-500">No audit logs found</div>}
      </div>
    </div>
  )
}

// Category Modal Component
function CategoryModal({
  category,
  onSave,
  onClose,
}: {
  category: Category | null
  onSave: (data: Partial<Category>) => void
  onClose: () => void
}) {
  const [formData, setFormData] = useState<Partial<Category>>({
    name: category?.name || '',
    description: category?.description || '',
    type: category?.type || 'both',
    color: category?.color || '#3B82F6',
    is_active: category?.is_active ?? true,
  })

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-gray-900">
            {category ? 'Edit Category' : 'Add Category'}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              rows={3}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="invoice">Invoice</option>
              <option value="expense">Expense</option>
              <option value="both">Both</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
            <input
              type="color"
              value={formData.color}
              onChange={(e) => setFormData({ ...formData, color: e.target.value })}
              className="w-full h-10 border border-gray-300 rounded-lg"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="is_active"
              checked={formData.is_active}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              className="w-4 h-4"
            />
            <label htmlFor="is_active" className="text-sm font-medium text-gray-700">
              Active
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(formData)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

