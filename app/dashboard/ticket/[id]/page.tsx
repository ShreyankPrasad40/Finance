'use client'

import { useEffect, useState, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { Ticket, TicketComment, TicketAttachment } from '@/lib/types'
import { format } from 'date-fns'
import {
  ArrowLeft,
  Paperclip,
  Send,
  User,
  AlertCircle,
  Clock,
  CheckCircle,
  XCircle,
  Download,
  X,
} from 'lucide-react'
import Link from 'next/link'

export default function TicketDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useAuth()
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [comments, setComments] = useState<TicketComment[]>([])
  const [attachments, setAttachments] = useState<TicketAttachment[]>([])
  const [loading, setLoading] = useState(true)
  const [commentText, setCommentText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (user && params.id) {
      fetchTicketData()
    }
  }, [user, params.id])

  const fetchTicketData = async () => {
    if (!user || !params.id) return

    // Fetch ticket
    const { data: ticketData, error: ticketError } = await supabase
      .from('tickets')
      .select('*')
      .eq('id', params.id)
      .or(`user_id.eq.${user.id},assigned_to.eq.${user.id}`)
      .single()

    if (ticketError || !ticketData) {
      console.error('Error fetching ticket:', ticketError)
      router.push('/dashboard/ticket')
      return
    }

    setTicket(ticketData)

    // Fetch comments
    const { data: commentsData } = await supabase
      .from('ticket_comments')
      .select('*')
      .eq('ticket_id', params.id)
      .order('created_at', { ascending: true })

    if (commentsData) {
      setComments(commentsData)
    }

    // Fetch attachments
    const { data: attachmentsData } = await supabase
      .from('ticket_attachments')
      .select('*')
      .eq('ticket_id', params.id)
      .order('created_at', { ascending: false })

    if (attachmentsData) {
      setAttachments(attachmentsData)
    }

    setLoading(false)
  }

  const updateStatus = async (newStatus: Ticket['status']) => {
    if (!ticket || !user) return

    const { error } = await supabase
      .from('tickets')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', ticket.id)

    if (!error) {
      setTicket({ ...ticket, status: newStatus })
    }
  }

  const updatePriority = async (newPriority: Ticket['priority']) => {
    if (!ticket || !user) return

    const { error } = await supabase
      .from('tickets')
      .update({ priority: newPriority, updated_at: new Date().toISOString() })
      .eq('id', ticket.id)

    if (!error) {
      setTicket({ ...ticket, priority: newPriority })
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setSelectedFiles(Array.from(e.target.files))
    }
  }

  const uploadFiles = async (commentId?: string) => {
    if (selectedFiles.length === 0) return

    setUploading(true)
    const uploadedAttachments: TicketAttachment[] = []

    for (const file of selectedFiles) {
      try {
        // Upload to Supabase Storage
        const fileExt = file.name.split('.').pop()
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`
        const filePath = `tickets/${ticket?.id}/${fileName}`

        const { error: uploadError } = await supabase.storage
          .from('ticket-attachments')
          .upload(filePath, file)

        if (uploadError) {
          console.error('Error uploading file:', uploadError)
          continue
        }

        // Get public URL
        const { data: urlData } = supabase.storage
          .from('ticket-attachments')
          .getPublicUrl(filePath)

        // Save attachment record
        const { data: attachmentData, error: attachmentError } = await supabase
          .from('ticket_attachments')
          .insert({
            ticket_id: ticket?.id,
            comment_id: commentId || null,
            user_id: user?.id,
            file_name: file.name,
            file_url: urlData.publicUrl,
            file_size: file.size,
            file_type: file.type,
          })
          .select()
          .single()

        if (!attachmentError && attachmentData) {
          uploadedAttachments.push(attachmentData)
        }
      } catch (error) {
        console.error('Error processing file:', error)
      }
    }

    setUploading(false)
    setSelectedFiles([])
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }

    if (uploadedAttachments.length > 0) {
      setAttachments([...uploadedAttachments, ...attachments])
    }
  }

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ticket || !user || !commentText.trim()) return

    try {
      // Create comment
      const { data: commentData, error: commentError } = await supabase
        .from('ticket_comments')
        .insert({
          ticket_id: ticket.id,
          user_id: user.id,
          comment: commentText,
        })
        .select()
        .single()

      if (commentError) throw commentError

      setComments([...comments, commentData])
      setCommentText('')

      // Upload files if any
      if (selectedFiles.length > 0) {
        await uploadFiles(commentData.id)
      }
    } catch (error) {
      console.error('Error submitting comment:', error)
      alert('Error submitting comment. Please try again.')
    }
  }

  const deleteAttachment = async (attachmentId: string) => {
    if (!confirm('Are you sure you want to delete this attachment?')) return

    const { error } = await supabase.from('ticket_attachments').delete().eq('id', attachmentId)

    if (!error) {
      setAttachments(attachments.filter((a) => a.id !== attachmentId))
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'open':
        return <AlertCircle className="w-5 h-5 text-blue-600" />
      case 'in_progress':
        return <Clock className="w-5 h-5 text-yellow-600" />
      case 'resolved':
        return <CheckCircle className="w-5 h-5 text-green-600" />
      case 'closed':
        return <XCircle className="w-5 h-5 text-gray-600" />
      default:
        return <AlertCircle className="w-5 h-5" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open':
        return 'bg-blue-100 text-blue-800'
      case 'in_progress':
        return 'bg-yellow-100 text-yellow-800'
      case 'resolved':
        return 'bg-green-100 text-green-800'
      case 'closed':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-800'
      case 'medium':
        return 'bg-yellow-100 text-yellow-800'
      case 'low':
        return 'bg-green-100 text-green-800'
      default:
        return 'bg-gray-100 text-gray-800'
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

  if (!ticket) {
    return null
  }

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard/ticket"
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{ticket.title}</h1>
              <p className="text-sm text-gray-600 mt-1">Ticket #{ticket.id.substring(0, 8)}</p>
            </div>
          </div>
        </div>

        {/* Ticket Info */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-4">
                <span className={`px-3 py-1 text-sm font-semibold rounded-full ${getStatusColor(ticket.status)}`}>
                  {ticket.status.replace('_', ' ')}
                </span>
                <span className={`px-3 py-1 text-sm font-semibold rounded-full ${getPriorityColor(ticket.priority)}`}>
                  {ticket.priority}
                </span>
              </div>
              <p className="text-gray-700 whitespace-pre-wrap">{ticket.description}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-200">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Status</label>
              <select
                value={ticket.status}
                onChange={(e) => updateStatus(e.target.value as Ticket['status'])}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 text-sm"
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Priority</label>
              <select
                value={ticket.priority}
                onChange={(e) => updatePriority(e.target.value as Ticket['priority'])}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-gray-200 text-xs text-gray-500">
            <p>Created {format(new Date(ticket.created_at), 'MMM dd, yyyy HH:mm')}</p>
            {ticket.updated_at !== ticket.created_at && (
              <p>Last updated {format(new Date(ticket.updated_at), 'MMM dd, yyyy HH:mm')}</p>
            )}
          </div>
        </div>

        {/* Attachments */}
        {attachments.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Attachments</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {attachments.map((attachment) => (
                <div
                  key={attachment.id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <Paperclip className="w-4 h-4 text-gray-400" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{attachment.file_name}</p>
                      {attachment.file_size && (
                        <p className="text-xs text-gray-500">
                          {(attachment.file_size / 1024).toFixed(2)} KB
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={attachment.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 text-blue-600 hover:text-blue-700"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                    <button
                      onClick={() => deleteAttachment(attachment.id)}
                      className="p-1 text-red-600 hover:text-red-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Comments */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Comments</h2>
          <div className="space-y-4 mb-6">
            {comments.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">No comments yet</p>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="flex gap-4 pb-4 border-b border-gray-200 last:border-0">
                  <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-gray-900">User</span>
                      <span className="text-xs text-gray-500">
                        {format(new Date(comment.created_at), 'MMM dd, yyyy HH:mm')}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{comment.comment}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Add Comment Form */}
          <form onSubmit={handleSubmitComment} className="space-y-3">
            <div>
              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                rows={4}
                placeholder="Add a comment..."
                className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 resize-none"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                  id="file-upload"
                />
                <label
                  htmlFor="file-upload"
                  className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer transition-colors"
                >
                  <Paperclip className="w-4 h-4" />
                  Attach Files
                </label>
                {selectedFiles.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600">{selectedFiles.length} file(s) selected</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFiles([])
                        if (fileInputRef.current) {
                          fileInputRef.current.value = ''
                        }
                      }}
                      className="text-xs text-red-600 hover:text-red-700"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={!commentText.trim() || uploading}
                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Uploading...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Post Comment
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

