export interface FinancialRecord {
  id: string
  user_id: string
  type: 'invoice' | 'expense'
  title: string
  amount: number
  description?: string
  date: string
  customer_id?: string | null
  status?: 'paid' | 'pending'
  created_at: string
  updated_at: string
}

export interface User {
  id: string
  email: string
}

export interface Notification {
  id: string
  user_id: string
  type: 'invoice_reminder' | 'expense_reminder' | 'system'
  category: 'invoice' | 'expense' | 'system'
  title: string
  message: string
  status: 'paid' | 'overdue' | 'upcoming' | 'info' | 'success' | 'warning'
  read: boolean
  record_id?: string
  due_date?: string
  created_at: string
}

export interface Customer {
  id: string
  user_id: string
  name: string
  email?: string
  phone?: string
  gst?: string
  address?: string
  city?: string
  state?: string
  zip_code?: string
  country?: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface CustomerActivity {
  id: string
  customer_id: string
  user_id: string
  activity_type: 'created' | 'updated' | 'invoice_added' | 'payment_received' | 'note_added'
  description: string
  metadata?: any
  created_at: string
}

export interface Ticket {
  id: string
  user_id: string
  title: string
  description: string
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  priority: 'low' | 'medium' | 'high'
  assigned_to?: string | null
  created_at: string
  updated_at: string
}

export interface TicketComment {
  id: string
  ticket_id: string
  user_id: string
  comment: string
  created_at: string
}

export interface TicketAttachment {
  id: string
  ticket_id: string
  comment_id?: string | null
  user_id: string
  file_name: string
  file_url: string
  file_size?: number | null
  file_type?: string | null
  created_at: string
}

export interface ForumPost {
  id: string
  user_id: string
  title: string
  content: string
  tags: string[]
  is_pinned: boolean
  likes_count: number
  comments_count: number
  views_count: number
  created_at: string
  updated_at: string
}

export interface ForumComment {
  id: string
  post_id: string
  user_id: string
  content: string
  likes_count: number
  created_at: string
  updated_at: string
}

export interface ForumLike {
  id: string
  post_id?: string | null
  comment_id?: string | null
  user_id: string
  created_at: string
}

export interface UserRole {
  id: string
  user_id: string
  role: 'user' | 'admin' | 'moderator'
  plan?: 'free' | 'pro'
  pro_plan_type?: 'monthly' | 'yearly' | null
  pro_since?: string | null
  created_at: string
  updated_at: string
}

export interface Category {
  id: string
  name: string
  description?: string
  type: 'invoice' | 'expense' | 'both'
  color: string
  icon?: string
  is_active: boolean
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface AuditLog {
  id: string
  user_id?: string | null
  action: string
  entity_type: string
  entity_id?: string | null
  details?: any
  ip_address?: string | null
  user_agent?: string | null
  created_at: string
}

export interface TransactionApproval {
  id: string
  transaction_id: string
  requested_by: string
  approved_by?: string | null
  status: 'pending' | 'approved' | 'rejected'
  comments?: string | null
  created_at: string
  updated_at: string
}

export interface UserAnalytics {
  user_id: string
  email: string
  total_transactions: number
  total_invoices: number
  total_expenses: number
  total_revenue: number
  total_expenses_amount: number
  pending_approvals: number
  last_activity: string
}