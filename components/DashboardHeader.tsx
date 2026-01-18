'use client'

import { useState, useRef, useEffect } from 'react'
import { useAuth } from './AuthProvider'
import { useSidebar } from './SidebarContext'
import { useRouter } from 'next/navigation'
import { Search, Bell, Plus, Calendar, Download, Menu, X, FileText, Users, ArrowRight, Settings, LayoutDashboard, Inbox, Ticket, Lightbulb, MessageSquare, BarChart3, Crown, Shield, HelpCircle } from 'lucide-react'
import { format, subDays, startOfMonth, endOfMonth, startOfWeek, endOfWeek, startOfYear, endOfYear } from 'date-fns'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { supabase } from '@/lib/supabase'
import { FinancialRecord } from '@/lib/types'
import { isAdmin, getUserPlan } from '@/lib/admin'

interface SearchResult {
  id: string
  type: 'record' | 'customer' | 'page'
  title: string
  subtitle: string
  href?: string
  icon?: React.ElementType
  amount?: number
  recordType?: 'invoice' | 'expense'
}

interface DashboardPage {
  name: string
  href: string
  keywords: string[]
  icon: React.ElementType
  subtitle: string
  requireAdmin?: boolean
}

export function DashboardHeader() {
  const { user, signOut } = useAuth()
  const { toggle } = useSidebar()
  const router = useRouter()
  const [startDate, setStartDate] = useState<Date>(startOfMonth(new Date()))
  const [endDate, setEndDate] = useState<Date>(endOfMonth(new Date()))
  const [timeframe, setTimeframe] = useState('Daily')
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [userIsAdmin, setUserIsAdmin] = useState(false)
  const [userPlan, setUserPlan] = useState<{
    plan: 'free' | 'pro'
    pro_plan_type?: 'monthly' | 'yearly' | null
  }>({ plan: 'free' })
  const [userName, setUserName] = useState<string>('')
  const datePickerRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLDivElement>(null)

  // All dashboard pages with their search keywords
  const dashboardPages: DashboardPage[] = [
    { name: 'Dashboard', href: '/dashboard', keywords: ['dashboard', 'overview', 'home', 'main'], icon: LayoutDashboard, subtitle: 'View your financial overview' },
    { name: 'Inbox', href: '/dashboard/inbox', keywords: ['inbox', 'messages', 'notifications', 'mail'], icon: Inbox, subtitle: 'View your notifications and messages' },
    { name: 'Customer', href: '/dashboard/customer', keywords: ['customer', 'customers', 'clients', 'client'], icon: Users, subtitle: 'Manage your customers' },
    { name: 'Ticket', href: '/dashboard/ticket', keywords: ['ticket', 'tickets', 'support', 'help ticket'], icon: Ticket, subtitle: 'Manage support tickets' },
    { name: 'Insight', href: '/dashboard/insight', keywords: ['insight', 'insights', 'analytics', 'analysis'], icon: Lightbulb, subtitle: 'Get financial insights' },
    { name: 'Forum', href: '/dashboard/forum', keywords: ['forum', 'forums', 'discussion', 'community'], icon: MessageSquare, subtitle: 'Join discussions and community' },
    { name: 'Reports', href: '/dashboard/reports', keywords: ['reports', 'report', 'analytics', 'statistics'], icon: BarChart3, subtitle: 'View financial reports' },
    { name: 'All Records', href: '/dashboard/records', keywords: ['records', 'record', 'transactions', 'invoices', 'expenses'], icon: FileText, subtitle: 'View all financial records' },
    { name: 'Pro Mode', href: '/dashboard/pro', keywords: ['pro', 'premium', 'upgrade', 'subscription'], icon: Crown, subtitle: 'Upgrade to Pro Mode' },
    { name: 'Settings', href: '/dashboard/settings', keywords: ['settings', 'setting', 'preferences', 'profile', 'security', 'notifications', 'api'], icon: Settings, subtitle: 'Manage your profile, preferences, and security' },
    { name: 'Help & Support', href: '/dashboard/help', keywords: ['help', 'support', 'assistance', 'faq', 'guide'], icon: HelpCircle, subtitle: 'Get help and support' },
    { name: 'Admin Panel', href: '/dashboard/admin', keywords: ['admin', 'administration', 'panel', 'manage users'], icon: Shield, subtitle: 'Admin dashboard and controls', requireAdmin: true },
  ]

  // Load user info and plan
  useEffect(() => {
    if (user) {
      checkAdminStatus()
      loadUserInfo()
      loadUserPlan()
      
      // Set up interval to check for plan changes (every 5 seconds)
      const planCheckInterval = setInterval(() => {
        loadUserPlan()
      }, 5000)

      // Refresh plan when page becomes visible (user returns to tab)
      const handleVisibilityChange = () => {
        if (!document.hidden) {
          loadUserPlan()
        }
      }

      document.addEventListener('visibilitychange', handleVisibilityChange)

      // Refresh plan when window gains focus
      const handleFocus = () => {
        loadUserPlan()
      }

      window.addEventListener('focus', handleFocus)

      return () => {
        clearInterval(planCheckInterval)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        window.removeEventListener('focus', handleFocus)
      }
    }
  }, [user])

  const loadUserInfo = () => {
    if (!user) {
      setUserName('User')
      return
    }
    const displayName = getUserDisplayName()
    setUserName(displayName)
  }

  const loadUserPlan = async () => {
    if (!user) return
    try {
      const planInfo = await getUserPlan(user.id)
      setUserPlan({
        plan: planInfo.plan,
        pro_plan_type: planInfo.pro_plan_type,
      })
    } catch (error) {
      console.error('Error loading user plan:', error)
    }
  }

  const checkAdminStatus = async () => {
    if (!user) return
    const admin = await isAdmin(user.id)
    setUserIsAdmin(admin)
  }

  // Get user name from metadata or email
  const getUserDisplayName = () => {
    if (!user) return 'User'
    return user.user_metadata?.full_name || 
           user.user_metadata?.name || 
           user.email?.split('@')[0] || 
           'User'
  }

  const userInitials = userName.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || 'U'

  // Format date range for display
  const dateRangeDisplay = `${format(startDate, 'd MMM')} - ${format(endDate, 'd MMM')}`

  // Handle timeframe changes and update date range
  const handleTimeframeChange = (value: string) => {
    setTimeframe(value)
    const today = new Date()
    
    switch (value) {
      case 'Daily':
        setStartDate(today)
        setEndDate(today)
        break
      case 'Weekly':
        setStartDate(startOfWeek(today))
        setEndDate(endOfWeek(today))
        break
      case 'Monthly':
        setStartDate(startOfMonth(today))
        setEndDate(endOfMonth(today))
        break
      case 'Yearly':
        setStartDate(startOfYear(today))
        setEndDate(endOfYear(today))
        break
    }
  }

  // Search function with debouncing
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([])
      setShowSearchResults(false)
      return
    }

    const searchTimeout = setTimeout(async () => {
      if (!user) return

      setIsSearching(true)
      const query = searchQuery.toLowerCase().trim()

      try {
        const results: SearchResult[] = []

        // Search dashboard pages
        dashboardPages.forEach((page) => {
          // Skip admin pages if user is not admin
          if (page.requireAdmin && !userIsAdmin) {
            return
          }

          // Check if query matches any keyword for this page
          const matches = page.keywords.some(keyword => 
            query.includes(keyword) || keyword.includes(query)
          )

          if (matches) {
            const Icon = page.icon
            results.push({
              id: page.href,
              type: 'page',
              title: page.name,
              subtitle: page.subtitle,
              href: page.href,
              icon: Icon,
            })
          }
        })

        // Search financial records
        const { data: records, error: recordsError } = await supabase
          .from('financial_records')
          .select('*')
          .eq('user_id', user.id)
          .or(`title.ilike.%${query}%,description.ilike.%${query}%`)
          .limit(5)
          .order('date', { ascending: false })

        // Search customers
        const { data: customers, error: customersError } = await supabase
          .from('customers')
          .select('*')
          .eq('user_id', user.id)
          .ilike('name', `%${query}%`)
          .limit(5)

        if (records && !recordsError) {
          records.forEach((record: FinancialRecord) => {
            results.push({
              id: record.id,
              type: 'record',
              title: record.title,
              subtitle: `${record.type === 'invoice' ? 'Invoice' : 'Expense'} • ${format(new Date(record.date), 'MMM d, yyyy')}`,
              amount: record.amount,
              recordType: record.type,
            })
          })
        }

        if (customers && !customersError) {
          customers.forEach((customer: any) => {
            results.push({
              id: customer.id,
              type: 'customer',
              title: customer.name,
              subtitle: customer.email || customer.phone || 'Customer',
            })
          })
        }

        setSearchResults(results)
        setShowSearchResults(results.length > 0)
      } catch (error) {
        console.error('Search error:', error)
        setSearchResults([])
      } finally {
        setIsSearching(false)
      }
    }, 300) // 300ms debounce

    return () => clearTimeout(searchTimeout)
  }, [searchQuery, user, userIsAdmin])

  // Close date picker and search results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (datePickerRef.current && !datePickerRef.current.contains(event.target as Node)) {
        setShowDatePicker(false)
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchResults(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const handleSearchResultClick = (result: SearchResult) => {
    if (result.type === 'record') {
      router.push('/dashboard/records')
    } else if (result.type === 'customer') {
      router.push(`/dashboard/customer/${result.id}`)
    } else if (result.type === 'page' && result.href) {
      router.push(result.href)
    }
    setSearchQuery('')
    setShowSearchResults(false)
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount)
  }

  return (
    <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 h-14 sm:h-16 fixed top-0 left-0 sm:left-72 right-0 z-40 shadow-sm">
      <div className="flex items-center justify-between h-full px-4 sm:px-5 md:px-6">
        {/* Left: Logo & Menu Button */}
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            onClick={toggle}
            className="lg:hidden p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors active:scale-95"
            aria-label="Toggle sidebar"
          >
            <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
          <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white hidden sm:block">Finance</h2>
        </div>

        {/* Center: Search */}
        <div className="flex-1 max-w-lg mx-3 sm:mx-4 lg:mx-8">
          <div className="relative" ref={searchRef}>
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-gray-400 dark:text-gray-500 pointer-events-none" />
            <input
              type="text"
              placeholder="Search dashboard, records, customers..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                if (e.target.value.trim()) {
                  setShowSearchResults(true)
                }
              }}
              onFocus={() => {
                if (searchResults.length > 0) {
                  setShowSearchResults(true)
                }
              }}
              className="w-full pl-10 sm:pl-12 pr-10 sm:pr-12 py-2 sm:py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white dark:focus:bg-gray-800 transition-all placeholder:text-gray-400 dark:placeholder:text-gray-500 text-gray-900 dark:text-white"
            />
            {isSearching && (
              <div className="absolute right-12 top-1/2 transform -translate-y-1/2">
                <div className="w-4 h-4 border-2 border-gray-300 dark:border-gray-600 border-t-blue-600 dark:border-t-blue-500 rounded-full animate-spin"></div>
              </div>
            )}
            {searchQuery && !isSearching && (
              <button
                onClick={() => {
                  setSearchQuery('')
                  setSearchResults([])
                  setShowSearchResults(false)
                }}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
              </button>
            )}
            {!searchQuery && (
              <kbd className="absolute right-3 top-1/2 transform -translate-y-1/2 hidden md:flex items-center gap-1 px-2 py-1 text-xs font-semibold text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md shadow-sm">
                ⌘ K
              </kbd>
            )}

            {/* Search Results Dropdown */}
            {showSearchResults && searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl max-h-96 overflow-y-auto z-50">
                <div className="p-2">
                  {searchResults.map((result) => (
                    <button
                      key={`${result.type}-${result.id}`}
                      onClick={() => handleSearchResultClick(result)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-blue-50 dark:hover:bg-gray-700 rounded-lg transition-colors text-left group"
                    >
                      <div className={`flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                        result.type === 'record'
                          ? result.recordType === 'invoice'
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 group-hover:bg-green-200 dark:group-hover:bg-green-900/50'
                            : 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 group-hover:bg-red-200 dark:group-hover:bg-red-900/50'
                          : result.type === 'customer'
                            ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 group-hover:bg-blue-200 dark:group-hover:bg-blue-900/50'
                            : 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 group-hover:bg-purple-200 dark:group-hover:bg-purple-900/50'
                      }`}>
                        {result.type === 'record' ? (
                          <FileText className="w-4 h-4" />
                        ) : result.type === 'customer' ? (
                          <Users className="w-4 h-4" />
                        ) : result.icon ? (
                          <result.icon className="w-4 h-4" />
                        ) : (
                          <Settings className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{result.title}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">{result.subtitle}</p>
                      </div>
                      {result.amount !== undefined && (
                        <div className="flex-shrink-0">
                          <p className={`text-sm font-bold ${
                            result.recordType === 'invoice' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                          }`}>
                            {formatCurrency(result.amount)}
                          </p>
                        </div>
                      )}
                      <ArrowRight className="w-4 h-4 text-gray-400 dark:text-gray-500 flex-shrink-0 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* No Results */}
            {showSearchResults && searchQuery.trim() && !isSearching && searchResults.length === 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50">
                <div className="p-6 text-center">
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">No results found</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">Try searching for "{searchQuery}" differently</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: User Actions */}
        <div className="flex items-center gap-2 sm:gap-3 lg:gap-4">
          <button className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors relative active:scale-95">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border-2 border-white dark:border-gray-900"></span>
          </button>

          <button className="hidden sm:flex p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors active:scale-95">
            <Plus className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 bg-gradient-to-br from-blue-600 to-blue-700 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-sm ring-2 ring-blue-100">
                {userInitials}
              </div>
              <div className="text-left hidden sm:block">
                <p className="text-sm font-semibold text-gray-900 dark:text-white truncate max-w-[120px] lg:max-w-none">{userName || user?.email?.split('@')[0] || 'User'}</p>
                <p className={`text-xs font-medium ${
                  userPlan.plan === 'pro' 
                    ? 'text-blue-600 dark:text-blue-400' 
                    : 'text-gray-500 dark:text-gray-400'
                }`}>
                  {userPlan.plan === 'pro' 
                    ? `Pro ${userPlan.pro_plan_type ? `(${userPlan.pro_plan_type.charAt(0).toUpperCase() + userPlan.pro_plan_type.slice(1)})` : ''}` 
                    : 'Free Plan'}
                </p>
              </div>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 border-l border-gray-200 dark:border-gray-800 pl-3 sm:pl-4">
            <div className="relative" ref={datePickerRef}>
              <button
                onClick={() => setShowDatePicker(!showDatePicker)}
                className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white px-3 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors font-medium active:scale-95"
              >
                <Calendar className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                <span>{dateRangeDisplay}</span>
              </button>
              
              {showDatePicker && (
                <div className="absolute right-0 top-full mt-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl p-5 z-50 w-96">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">Select Date Range</h3>
                    <button
                      onClick={() => setShowDatePicker(false)}
                      className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                    >
                      <X className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    </button>
                  </div>
                  
                  <div className="mb-4">
                    <DatePicker
                      selected={startDate}
                      onChange={(date: Date | null) => {
                        if (!date) return
                        setStartDate(date)
                        if (date > endDate) {
                          setEndDate(date)
                        }
                      }}
                      selectsStart
                      startDate={startDate}
                      endDate={endDate}
                      maxDate={endDate}
                      inline
                      calendarClassName="!border-0 !shadow-none"
                    />
                  </div>
                  
                  <div className="flex gap-3 mb-4">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">Start Date</label>
                      <DatePicker
                        selected={startDate}
                        onChange={(date: Date | null) => {
                          if (!date) return
                          setStartDate(date)
                          if (date > endDate) {
                            setEndDate(date)
                          }
                        }}
                        selectsStart
                        startDate={startDate}
                        endDate={endDate}
                        maxDate={endDate}
                        className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                        dateFormat="MMM d, yyyy"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">End Date</label>
                      <DatePicker
                        selected={endDate}
                        onChange={(date: Date | null) => {
                          if (!date) return
                          setEndDate(date)
                          if (date < startDate) {
                            setStartDate(date)
                          }
                        }}
                        selectsEnd
                        startDate={startDate}
                        endDate={endDate}
                        minDate={startDate}
                        className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                        dateFormat="MMM d, yyyy"
                      />
                    </div>
                  </div>
                  
                  <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">Quick Select</label>
                    <select
                      value={timeframe}
                      onChange={(e) => {
                        handleTimeframeChange(e.target.value)
                        setShowDatePicker(false)
                      }}
                      className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white transition-all"
                    >
                      <option value="Daily">Today</option>
                      <option value="Weekly">This Week</option>
                      <option value="Monthly">This Month</option>
                      <option value="Yearly">This Year</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          <button className="hidden lg:flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-semibold transition-colors active:scale-95">
            <Download className="w-4 h-4" />
            <span className="hidden xl:inline">Export CSV</span>
          </button>

          <button
            onClick={signOut}
            className="px-3 sm:px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors font-medium active:scale-95"
          >
            <span className="hidden sm:inline">Sign Out</span>
            <span className="sm:hidden">Out</span>
          </button>
        </div>
      </div>
    </header>
  )
}

