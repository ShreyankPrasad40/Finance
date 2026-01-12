'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from './AuthProvider'
import { useSidebar } from './SidebarContext'
import { supabase } from '@/lib/supabase'
import { 
  LayoutDashboard, 
  Inbox, 
  Users, 
  Ticket, 
  Lightbulb, 
  MessageSquare, 
  BarChart3,
  Settings,
  HelpCircle,
  Mail,
  ChevronDown,
  Crown,
  X,
  Shield,
  ArrowRight
} from 'lucide-react'
import { isAdmin } from '@/lib/admin'

interface NavItem {
  name: string
  href: string
  icon: React.ElementType
  badge?: string
  children?: NavItem[]
}

const mainItems: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Inbox', href: '/dashboard/inbox', icon: Inbox },
  { name: 'Customer', href: '/dashboard/customer', icon: Users },
  { name: 'Ticket', href: '/dashboard/ticket', icon: Ticket },
]

const toolsItems: NavItem[] = [
  { name: 'Insight', href: '/dashboard/insight', icon: Lightbulb },
  { name: 'Forum', href: '/dashboard/forum', icon: MessageSquare },
  { name: 'Reports', href: '/dashboard/reports', icon: BarChart3 },
  { name: 'Pro Mode', href: '/dashboard/pro', icon: Crown },
]

export function Sidebar() {
  const pathname = usePathname()
  const { user } = useAuth()
  const { isOpen, close } = useSidebar()
  const [unreadCount, setUnreadCount] = useState(0)
  const [userIsAdmin, setUserIsAdmin] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  // Check screen size and handle responsive behavior
  useEffect(() => {
    const checkScreenSize = () => {
      const mobile = window.innerWidth < 1024 // lg breakpoint
      setIsMobile(mobile)
      
      // On large screens, sidebar should always be visible (handled by CSS)
      // On mobile/tablet, sidebar state is controlled by isOpen
    }

    checkScreenSize()
    window.addEventListener('resize', checkScreenSize)

    return () => window.removeEventListener('resize', checkScreenSize)
  }, [])

  useEffect(() => {
    if (user) {
      fetchUnreadCount()
      checkAdminStatus()
      
      // Subscribe to notification changes
      const channel = supabase
        .channel('sidebar-notifications')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`,
          },
          () => {
            fetchUnreadCount()
          }
        )
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    }
  }, [user])

  const checkAdminStatus = async () => {
    if (!user) return
    const admin = await isAdmin(user.id)
    setUserIsAdmin(admin)
  }

  const fetchUnreadCount = async () => {
    if (!user) return

    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('read', false)

    if (!error) {
      setUnreadCount(count || 0)
    }
  }

  const NavLink = ({ item, badge }: { item: NavItem; badge?: number }) => {
    const isActive = pathname === item.href
    const Icon = item.icon

    return (
      <Link
        href={item.href}
        onClick={() => {
          // Close sidebar on mobile/tablet when link is clicked
          if (isMobile) {
            close()
          }
        }}
        className={`group flex items-center gap-3 px-3 sm:px-4 py-2.5 rounded-lg transition-all text-sm sm:text-base relative ${
          isActive
            ? 'bg-blue-600 dark:bg-blue-700 text-white font-semibold shadow-sm'
            : 'text-gray-700 dark:text-gray-300 hover:bg-white dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white hover:shadow-sm'
        }`}
      >
        <Icon className={`w-5 h-5 flex-shrink-0 transition-colors ${
          isActive ? 'text-white' : 'text-gray-500 dark:text-gray-400 group-hover:text-gray-700 dark:group-hover:text-gray-200'
        }`} />
        <span className="truncate flex-1">{item.name}</span>
        {badge !== undefined && badge > 0 && (
          <span className={`ml-auto text-xs font-bold px-2 py-0.5 rounded-full min-w-[22px] text-center ${
            isActive 
              ? 'bg-white/20 text-white' 
              : 'bg-blue-600 text-white'
          }`}>
            {badge > 99 ? '99+' : badge}
          </span>
        )}
        {item.badge && (
          <span className={`ml-auto text-xs font-semibold px-2 py-0.5 rounded-full ${
            isActive 
              ? 'bg-white/20 text-white' 
              : 'bg-blue-100 text-blue-600'
          }`}>
            {item.badge}
          </span>
        )}
        {item.children && (
          <ChevronDown className={`w-4 h-4 ml-auto transition-transform ${
            isActive ? 'text-white' : 'text-gray-400 dark:text-gray-500'
          }`} />
        )}
        {isActive && (
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-white rounded-r-full"></div>
        )}
      </Link>
    )
  }

  return (
    <>
      {/* Mobile/Tablet Overlay */}
      {isOpen && isMobile && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={close}
          aria-hidden="true"
        />
      )}
      
      {/* Sidebar */}
      <aside
        className={`
          w-64 sm:w-72 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 h-screen fixed left-0 top-0 
          flex flex-col z-50 shadow-sm
          transform transition-transform duration-300 ease-in-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0
        `}
      >
        {/* Header - Fixed */}
        <div className="flex-shrink-0 p-5 sm:p-6 flex items-center justify-between border-b border-gray-200 dark:border-gray-800 bg-gradient-to-r from-blue-600 to-blue-700 dark:from-blue-700 dark:to-blue-800">
          <h1 className="text-xl sm:text-2xl font-bold text-white">Finance</h1>
          <button
            onClick={close}
            className="lg:hidden p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gray-50/50 dark:bg-gray-900/50">
          <nav className="px-3 sm:px-4 space-y-6 sm:space-y-8 py-5 sm:py-6">
            <div>
              <h2 className="text-[10px] sm:text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-3">
                MAIN
              </h2>
              <div className="space-y-1">
                {mainItems.map((item) => (
                  <NavLink 
                    key={item.href} 
                    item={item} 
                    badge={item.name === 'Inbox' ? unreadCount : undefined}
                  />
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-[10px] sm:text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-3">
                TOOLS
              </h2>
              <div className="space-y-1">
                {toolsItems.map((item) => (
                  <NavLink key={item.href} item={item} />
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-[10px] sm:text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-3">
                RECORDS
              </h2>
              <div className="space-y-1">
                <NavLink item={{ name: 'All Records', href: '/dashboard/records', icon: BarChart3 }} />
              </div>
            </div>

            {userIsAdmin && (
              <div>
                <h2 className="text-[10px] sm:text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-3">
                  ADMIN
                </h2>
                <div className="space-y-1">
                  <NavLink item={{ name: 'Admin Panel', href: '/dashboard/admin', icon: Shield }} />
                </div>
              </div>
            )}

            {/* Bottom Links - Part of scrollable content */}
            <div className="pt-6 border-t border-gray-200 dark:border-gray-800 mt-6">
              <div className="space-y-1 mb-4">
                <Link
                  href="/dashboard/settings"
                  onClick={() => {
                    if (isMobile) {
                      close()
                    }
                  }}
                  className={`flex items-center gap-3 px-3 sm:px-4 py-2.5 rounded-lg transition-all text-sm sm:text-base ${
                    pathname === '/dashboard/settings'
                      ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-medium'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  <Settings className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
                  <span>Settings</span>
                </Link>
                <Link
                  href="/dashboard/help"
                  onClick={() => {
                    if (isMobile) {
                      close()
                    }
                  }}
                  className={`flex items-center gap-3 px-3 sm:px-4 py-2.5 rounded-lg transition-all text-sm sm:text-base ${
                    pathname === '/dashboard/help'
                      ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-medium'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
                  <span className="hidden sm:inline">Help & Support</span>
                  <span className="sm:hidden">Help</span>
                </Link>
              </div>

              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl p-4 border border-blue-100 dark:border-blue-800">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-10 h-10 bg-blue-600 dark:bg-blue-700 rounded-lg flex items-center justify-center">
                    <Mail className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">Invitation</p>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 hidden sm:block">3 invite available now.</p>
                  </div>
                  <button className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex-shrink-0 transition-colors">
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </nav>
        </div>
      </aside>
    </>
  )
}

