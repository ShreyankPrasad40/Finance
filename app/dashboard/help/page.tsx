'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { 
  Search, 
  HelpCircle, 
  MessageSquare, 
  Ticket, 
  MessageCircle, 
  BookOpen, 
  Activity,
  ChevronDown,
  ChevronUp,
  Plus,
  ExternalLink,
  CheckCircle,
  XCircle,
  AlertCircle,
  Clock
} from 'lucide-react'

interface FAQ {
  id: number
  question: string
  answer: string
  category: string
}

interface Ticket {
  id: string
  title: string
  status: string
  priority: string
  created_at: string
  updated_at: string
}

interface SystemStatus {
  service: string
  status: 'operational' | 'degraded' | 'down'
  uptime: string
}

export default function HelpPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'faqs' | 'submit' | 'tickets' | 'chat' | 'tutorials' | 'status'>('faqs')
  const [expandedFAQ, setExpandedFAQ] = useState<number | null>(null)
  const [myTickets, setMyTickets] = useState<Ticket[]>([])
  const [loadingTickets, setLoadingTickets] = useState(false)
  const [systemStatus, setSystemStatus] = useState<SystemStatus[]>([])
  const [chatOpen, setChatOpen] = useState(false)
  const [chatMessages, setChatMessages] = useState<Array<{ id?: string, role: 'user' | 'support', message: string, time: string, user_id?: string }>>([])
  const [chatInput, setChatInput] = useState('')
  const [chatSessionId, setChatSessionId] = useState<string | null>(null)
  const [loadingChat, setLoadingChat] = useState(false)

  const faqs: FAQ[] = [
    {
      id: 1,
      question: 'How do I create a new invoice?',
      answer: 'To create a new invoice, go to the Records page and click the "Create Invoice" button. Fill in the customer details, items, and amounts, then save.',
      category: 'Getting Started'
    },
    {
      id: 2,
      question: 'How do I upgrade to Pro Mode?',
      answer: 'Navigate to the Pro Mode page from the sidebar and select your preferred plan (Monthly or Yearly). Complete the payment through Stripe to activate your Pro subscription.',
      category: 'Billing'
    },
    {
      id: 3,
      question: 'Can I export my financial data?',
      answer: 'Yes! Pro users can export their data in CSV format. Go to the Reports page and click the "Export" button. Free users can upgrade to Pro to access this feature.',
      category: 'Features'
    },
    {
      id: 4,
      question: 'How do I add a customer?',
      answer: 'Go to the Customer page and click "Add Customer". Fill in the customer\'s name, email, phone, and address. You can then use this customer when creating invoices.',
      category: 'Getting Started'
    },
    {
      id: 5,
      question: 'What payment methods are accepted?',
      answer: 'We accept all major credit cards and debit cards through Stripe. Your payment is processed securely and your subscription is activated immediately after payment.',
      category: 'Billing'
    },
    {
      id: 6,
      question: 'How do I cancel my Pro subscription?',
      answer: 'Go to Settings > Subscription and click "Cancel Subscription". Your Pro features will remain active until the end of your current billing period.',
      category: 'Billing'
    },
    {
      id: 7,
      question: 'Can I customize invoice templates?',
      answer: 'Yes! Pro users can customize invoice templates with their logo, colors, and branding. Go to Settings > Templates to customize your invoice design.',
      category: 'Features'
    },
    {
      id: 8,
      question: 'How do I track expenses?',
      answer: 'Go to the Records page and click "Create Expense". Fill in the expense details including category, amount, and date. You can view all expenses in the Records section.',
      category: 'Getting Started'
    },
    {
      id: 9,
      question: 'Is my data secure?',
      answer: 'Yes, we use industry-standard encryption and security measures. All data is stored securely in Supabase and backed up regularly. We never share your data with third parties.',
      category: 'Security'
    },
    {
      id: 10,
      question: 'How do I generate financial reports?',
      answer: 'Go to the Reports page and select the type of report you want (Revenue, Expenses, Profit & Loss, etc.). Choose your date range and click "Generate Report".',
      category: 'Features'
    }
  ]

  const tutorials = [
    {
      id: 1,
      title: 'Getting Started with Finance App',
      description: 'Learn the basics of using the Finance app to manage your business finances',
      duration: '5 min',
      category: 'Getting Started',
      link: '#'
    },
    {
      id: 2,
      title: 'Creating and Managing Invoices',
      description: 'Step-by-step guide to creating professional invoices for your customers',
      duration: '8 min',
      category: 'Invoicing',
      link: '#'
    },
    {
      id: 3,
      title: 'Tracking Expenses and Categories',
      description: 'How to track expenses, categorize them, and generate expense reports',
      duration: '6 min',
      category: 'Expenses',
      link: '#'
    },
    {
      id: 4,
      title: 'Understanding Financial Reports',
      description: 'Learn how to read and interpret your financial reports and analytics',
      duration: '10 min',
      category: 'Reports',
      link: '#'
    },
    {
      id: 5,
      title: 'Customer Management Best Practices',
      description: 'Tips for managing customer information and building customer relationships',
      duration: '7 min',
      category: 'Customers',
      link: '#'
    },
    {
      id: 6,
      title: 'Pro Mode Features Overview',
      description: 'Explore all the advanced features available in Pro Mode',
      duration: '12 min',
      category: 'Pro Features',
      link: '#'
    }
  ]

  useEffect(() => {
    if (user && activeTab === 'tickets') {
      fetchMyTickets()
    }
    if (activeTab === 'status') {
      fetchSystemStatus()
    }
    if (user && activeTab === 'chat' && chatOpen) {
      loadChatMessages()
    }
  }, [user, activeTab, chatOpen])

  const fetchMyTickets = async () => {
    if (!user) return
    setLoadingTickets(true)
    try {
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10)

      if (error) throw error
      setMyTickets(data || [])
    } catch (error) {
      console.error('Error fetching tickets:', error)
    } finally {
      setLoadingTickets(false)
    }
  }

  const fetchSystemStatus = () => {
    // Mock system status data
    setSystemStatus([
      { service: 'API', status: 'operational', uptime: '99.9%' },
      { service: 'Database', status: 'operational', uptime: '99.8%' },
      { service: 'Payment Processing', status: 'operational', uptime: '99.9%' },
      { service: 'File Storage', status: 'operational', uptime: '99.7%' },
      { service: 'Email Service', status: 'operational', uptime: '99.6%' }
    ])
  }

  const filteredFAQs = faqs.filter(faq => 
    faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.answer.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.category.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleSubmitTicket = () => {
    router.push('/dashboard/ticket')
  }

  const loadChatMessages = async () => {
    if (!user) return
    setLoadingChat(true)
    try {
      // Get or create session ID
      let sessionId = chatSessionId
      if (!sessionId) {
        // Get the most recent session for this user
        const { data: recentMessages } = await supabase
          .from('chat_messages')
          .select('session_id')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .single()

        if (recentMessages?.session_id) {
          sessionId = recentMessages.session_id
          setChatSessionId(sessionId)
        } else {
          // Create new session
          sessionId = crypto.randomUUID()
          setChatSessionId(sessionId)
        }
      }

      // Load messages for this session
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true })

      if (error) throw error

      if (data) {
        const formattedMessages = data.map(msg => ({
          id: msg.id,
          role: msg.role as 'user' | 'support',
          message: msg.message,
          time: new Date(msg.created_at).toLocaleTimeString(),
          user_id: msg.user_id
        }))
        setChatMessages(formattedMessages)
      }
    } catch (error) {
      console.error('Error loading chat messages:', error)
    } finally {
      setLoadingChat(false)
    }
  }

  const handleSendChatMessage = async () => {
    if (!chatInput.trim() || !user) return
    
    const messageText = chatInput.trim()
    setChatInput('')

    // Generate session ID if not exists
    let sessionId = chatSessionId
    if (!sessionId) {
      sessionId = crypto.randomUUID()
      setChatSessionId(sessionId)
    }

    try {
      // Save user message to database
      const { data: userMessage, error: userError } = await supabase
        .from('chat_messages')
        .insert({
          user_id: user.id,
          message: messageText,
          role: 'user',
          session_id: sessionId
        })
        .select()
        .single()

      if (userError) throw userError

      // Add user message to local state
      const newUserMessage = {
        id: userMessage.id,
        role: 'user' as const,
        message: messageText,
        time: new Date().toLocaleTimeString(),
        user_id: user.id
      }
      setChatMessages(prev => [...prev, newUserMessage])

      // Simulate support response (in real app, this would be handled by support team)
      setTimeout(async () => {
        const supportResponse = 'Thank you for your message. Our support team will respond shortly. In the meantime, you can check our FAQs for quick answers.'
        
        // Save support response to database
        const { data: supportMessage, error: supportError } = await supabase
          .from('chat_messages')
          .insert({
            user_id: user.id,
            message: supportResponse,
            role: 'support',
            session_id: sessionId
          })
          .select()
          .single()

        if (!supportError && supportMessage) {
          const newSupportMessage = {
            id: supportMessage.id,
            role: 'support' as const,
            message: supportResponse,
            time: new Date().toLocaleTimeString(),
            user_id: user.id
          }
          setChatMessages(prev => [...prev, newSupportMessage])
        }
      }, 1000)
    } catch (error) {
      console.error('Error sending chat message:', error)
      // Re-add message to input on error
      setChatInput(messageText)
    }
  }

  const handleStartChat = () => {
    setChatOpen(true)
    setChatSessionId(null) // Start new session
    setChatMessages([])
  }

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'open':
        return 'bg-blue-100 text-blue-800'
      case 'in progress':
        return 'bg-yellow-100 text-yellow-800'
      case 'resolved':
        return 'bg-green-100 text-green-800'
      case 'closed':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getSystemStatusIcon = (status: SystemStatus['status']) => {
    switch (status) {
      case 'operational':
        return <CheckCircle className="w-5 h-5 text-green-600" />
      case 'degraded':
        return <AlertCircle className="w-5 h-5 text-yellow-600" />
      case 'down':
        return <XCircle className="w-5 h-5 text-red-600" />
    }
  }

  const tabs = [
    { id: 'faqs', label: 'FAQs', icon: HelpCircle },
    { id: 'submit', label: 'Submit Ticket', icon: Ticket },
    { id: 'tickets', label: 'My Tickets', icon: MessageSquare },
    { id: 'chat', label: 'Live Chat', icon: MessageCircle },
    { id: 'tutorials', label: 'Tutorials', icon: BookOpen },
    { id: 'status', label: 'System Status', icon: Activity }
  ]

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-2">Help & Support</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Find answers, get help, and contact our support team</p>
        </div>

        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search help articles, FAQs, and tutorials..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6">
          <div className="flex flex-wrap gap-2 border-b border-gray-200">
            {tabs.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
                    activeTab === tab.id
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:text-white hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.label.split(' ')[0]}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Content */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
          {/* FAQs Tab */}
          {activeTab === 'faqs' && (
            <div className="p-4 sm:p-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Frequently Asked Questions</h2>
              <div className="space-y-3">
                {filteredFAQs.length === 0 ? (
                  <div className="text-center py-8">
                    <HelpCircle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                    <p className="text-gray-600 dark:text-gray-400">No FAQs found matching your search.</p>
                  </div>
                ) : (
                  filteredFAQs.map((faq) => (
                    <div
                      key={faq.id}
                      className="border border-gray-200 rounded-lg overflow-hidden"
                    >
                      <button
                        onClick={() => setExpandedFAQ(expandedFAQ === faq.id ? null : faq.id)}
                        className="w-full flex items-center justify-between p-4 text-left hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                              {faq.category}
                            </span>
                          </div>
                          <p className="font-semibold text-gray-900 dark:text-white">{faq.question}</p>
                        </div>
                        {expandedFAQ === faq.id ? (
                          <ChevronUp className="w-5 h-5 text-gray-400 flex-shrink-0 ml-4" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-gray-400 flex-shrink-0 ml-4" />
                        )}
                      </button>
                      {expandedFAQ === faq.id && (
                        <div className="px-4 pb-4 pt-0 border-t border-gray-100">
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-3">{faq.answer}</p>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Submit Ticket Tab */}
          {activeTab === 'submit' && (
            <div className="p-4 sm:p-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Submit a Support Ticket</h2>
              <div className="max-w-2xl">
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  Can't find what you're looking for? Submit a support ticket and our team will get back to you within 24 hours.
                </p>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                  <div className="flex items-start gap-3">
                    <HelpCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-blue-900 mb-1">Before submitting a ticket:</p>
                      <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                        <li>Check our FAQs for quick answers</li>
                        <li>Search our help articles</li>
                        <li>Review our tutorials</li>
                      </ul>
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleSubmitTicket}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors"
                >
                  <Plus className="w-5 h-5" />
                  Create Support Ticket
                </button>
              </div>
            </div>
          )}

          {/* My Tickets Tab */}
          {activeTab === 'tickets' && (
            <div className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">My Support Tickets</h2>
                <button
                  onClick={handleSubmitTicket}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  New Ticket
                </button>
              </div>
              {loadingTickets ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="mt-4 text-gray-600 dark:text-gray-400">Loading tickets...</p>
                </div>
              ) : myTickets.length === 0 ? (
                <div className="text-center py-8">
                  <Ticket className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600 dark:text-gray-400 mb-4">You haven't submitted any tickets yet.</p>
                  <button
                    onClick={handleSubmitTicket}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
                  >
                    Create Your First Ticket
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors cursor-pointer"
                      onClick={() => router.push(`/dashboard/ticket/${ticket.id}`)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold text-gray-900 dark:text-white">{ticket.title}</h3>
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded ${getStatusColor(ticket.status)}`}>
                              {ticket.status}
                            </span>
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                              ticket.priority === 'high' ? 'bg-red-100 text-red-800' :
                              ticket.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {ticket.priority}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Created {new Date(ticket.created_at).toLocaleDateString()}
                            </span>
                            {ticket.updated_at !== ticket.created_at && (
                              <span>Updated {new Date(ticket.updated_at).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live Chat Tab */}
          {activeTab === 'chat' && (
            <div className="p-4 sm:p-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Live Chat Support</h2>
              <div className="max-w-2xl">
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  Chat with our support team in real-time. Our average response time is under 2 minutes.
                </p>
                
                {!chatOpen ? (
                  <button
                    onClick={handleStartChat}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors"
                  >
                    <MessageCircle className="w-5 h-5" />
                    Start Live Chat
                  </button>
                ) : (
                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <div className="bg-blue-600 text-white p-4 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                        <span className="font-semibold">Support Team</span>
                      </div>
                      <button
                        onClick={() => setChatOpen(false)}
                        className="text-white hover:text-gray-200"
                      >
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="h-96 overflow-y-auto p-4 bg-gray-50 space-y-4">
                      {loadingChat ? (
                        <div className="text-center py-8">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading messages...</p>
                        </div>
                      ) : chatMessages.length === 0 ? (
                        <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                          <MessageCircle className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                          <p>Start a conversation with our support team</p>
                        </div>
                      ) : (
                        chatMessages.map((msg, idx) => (
                          <div
                            key={idx}
                            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                          >
                            <div className={`max-w-[80%] rounded-lg p-3 ${
                              msg.role === 'user'
                                ? 'bg-blue-600 text-white'
                                : 'bg-white border border-gray-200 text-gray-900 dark:text-white'
                            }`}>
                              <p className="text-sm">{msg.message}</p>
                              <p className={`text-xs mt-1 ${
                                msg.role === 'user' ? 'text-blue-100' : 'text-gray-500 dark:text-gray-400'
                              }`}>
                                {msg.time}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="border-t border-gray-200 p-4 bg-white">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && handleSendChatMessage()}
                          placeholder="Type your message..."
                          className="flex-1 px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                        />
                        <button
                          onClick={handleSendChatMessage}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tutorials Tab */}
          {activeTab === 'tutorials' && (
            <div className="p-4 sm:p-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Video Tutorials & Guides</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {tutorials.map((tutorial) => (
                  <div
                    key={tutorial.id}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer"
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <BookOpen className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                          {tutorial.category}
                        </span>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{tutorial.duration}</p>
                      </div>
                    </div>
                    <h3 className="font-semibold text-gray-900 dark:text-white mb-2">{tutorial.title}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">{tutorial.description}</p>
                    <button className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1">
                      Watch Tutorial
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* System Status Tab */}
          {activeTab === 'status' && (
            <div className="p-4 sm:p-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">System Status</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-6">Real-time status of all our services</p>
              <div className="space-y-3">
                {systemStatus.map((service, idx) => (
                  <div
                    key={idx}
                    className="border border-gray-200 rounded-lg p-4 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      {getSystemStatusIcon(service.status)}
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{service.service}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Uptime: {service.uptime}</p>
                      </div>
                    </div>
                    <span className={`text-xs font-semibold px-2 py-1 rounded ${
                      service.status === 'operational' ? 'bg-green-100 text-green-800' :
                      service.status === 'degraded' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {service.status.charAt(0).toUpperCase() + service.status.slice(1)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <p className="text-sm font-semibold text-green-900">All systems operational</p>
                </div>
                <p className="text-xs text-green-700 mt-1">Last updated: {new Date().toLocaleString()}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
