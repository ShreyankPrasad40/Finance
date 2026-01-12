'use client'

import { AuthProvider } from '@/components/AuthProvider'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { SidebarProvider } from '@/components/SidebarContext'
import { Sidebar } from '@/components/Sidebar'
import { DashboardHeader } from '@/components/DashboardHeader'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AuthProvider>
      <ProtectedRoute>
        <SidebarProvider>
          <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
            <Sidebar />
            <DashboardHeader />
            <main className="page-transition">{children}</main>
          </div>
        </SidebarProvider>
      </ProtectedRoute>
    </AuthProvider>
  )
}

