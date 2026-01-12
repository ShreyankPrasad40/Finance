'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { ForumPost, ForumComment, ForumLike } from '@/lib/types'
import { format } from 'date-fns'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  ArrowLeft,
  Heart,
  MessageSquare,
  Pin,
  Send,
  User,
  Eye,
} from 'lucide-react'
import Link from 'next/link'

export default function ForumPostDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useAuth()
  const [post, setPost] = useState<ForumPost | null>(null)
  const [comments, setComments] = useState<ForumComment[]>([])
  const [loading, setLoading] = useState(true)
  const [commentText, setCommentText] = useState('')
  const [isLiked, setIsLiked] = useState(false)
  const [userCommentLikes, setUserCommentLikes] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (user && params.id) {
      fetchPostData()
    }
  }, [user, params.id])

  const fetchPostData = async () => {
    if (!user || !params.id) return

    // Fetch post
    const { data: postData, error: postError } = await supabase
      .from('forum_posts')
      .select('*')
      .eq('id', params.id)
      .single()

    if (postError || !postData) {
      console.error('Error fetching post:', postError)
      router.push('/dashboard/forum')
      return
    }

    setPost(postData)

    // Increment views
    const currentViews = postData.views_count || 0
    await supabase
      .from('forum_posts')
      .update({ views_count: currentViews + 1 })
      .eq('id', params.id)

    // Check if user liked the post
    const { data: likeData } = await supabase
      .from('forum_likes')
      .select('id')
      .eq('post_id', params.id)
      .eq('user_id', user.id)
      .single()

    setIsLiked(!!likeData)

    // Fetch comments
    const { data: commentsData } = await supabase
      .from('forum_comments')
      .select('*')
      .eq('post_id', params.id)
      .order('created_at', { ascending: true })

    if (commentsData) {
      setComments(commentsData)

      // Fetch user likes for comments
      const { data: commentLikes } = await supabase
        .from('forum_likes')
        .select('comment_id')
        .eq('user_id', user.id)
        .not('comment_id', 'is', null)
        .in('comment_id', commentsData.map((c) => c.id))

      if (commentLikes) {
        setUserCommentLikes(new Set(commentLikes.map((l) => l.comment_id!)))
      }
    }

    setLoading(false)
  }


  const toggleLike = async () => {
    if (!user || !post) return

    try {
      if (isLiked) {
        const { error } = await supabase
          .from('forum_likes')
          .delete()
          .eq('post_id', post.id)
          .eq('user_id', user.id)

        if (!error) {
          setIsLiked(false)
          await fetchPostData()
        }
      } else {
        const { error } = await supabase.from('forum_likes').insert({
          post_id: post.id,
          user_id: user.id,
        })

        if (!error) {
          setIsLiked(true)
          await fetchPostData()
        }
      }
    } catch (error) {
      console.error('Error toggling like:', error)
    }
  }

  const toggleCommentLike = async (commentId: string) => {
    if (!user) return

    const isLiked = userCommentLikes.has(commentId)

    try {
      if (isLiked) {
        const { error } = await supabase
          .from('forum_likes')
          .delete()
          .eq('comment_id', commentId)
          .eq('user_id', user.id)

        if (!error) {
          setUserCommentLikes((prev) => {
            const newSet = new Set(prev)
            newSet.delete(commentId)
            return newSet
          })
          await fetchPostData()
        }
      } else {
        const { error } = await supabase.from('forum_likes').insert({
          comment_id: commentId,
          user_id: user.id,
        })

        if (!error) {
          setUserCommentLikes((prev) => new Set(prev).add(commentId))
          await fetchPostData()
        }
      }
    } catch (error) {
      console.error('Error toggling comment like:', error)
    }
  }

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!post || !user || !commentText.trim()) return

    try {
      const { error } = await supabase.from('forum_comments').insert({
        post_id: post.id,
        user_id: user.id,
        content: commentText,
      })

      if (error) throw error

      setCommentText('')
      await fetchPostData()
    } catch (error) {
      console.error('Error submitting comment:', error)
      alert('Error submitting comment. Please try again.')
    }
  }

  const togglePin = async () => {
    if (!post) return

    try {
      const { error } = await supabase
        .from('forum_posts')
        .update({ is_pinned: !post.is_pinned })
        .eq('id', post.id)

      if (!error) {
        await fetchPostData()
      }
    } catch (error) {
      console.error('Error toggling pin:', error)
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

  if (!post) {
    return null
  }

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <Link
            href="/dashboard/forum"
            className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <button
            onClick={togglePin}
            className={`p-2 rounded-lg transition-colors ${
              post.is_pinned
                ? 'text-yellow-600 hover:bg-yellow-50'
                : 'text-gray-400 hover:bg-gray-100'
            }`}
            title={post.is_pinned ? 'Unpin post' : 'Pin post'}
          >
            <Pin className={`w-5 h-5 ${post.is_pinned ? 'fill-yellow-600' : ''}`} />
          </button>
        </div>

        {/* Post */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <div className="flex items-start gap-2 mb-4">
            {post.is_pinned && (
              <Pin className="w-5 h-5 text-yellow-600 fill-yellow-600 flex-shrink-0 mt-1" />
            )}
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900 mb-3">{post.title}</h1>
              <div className="flex items-center gap-2 mb-4 flex-wrap">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1 text-sm font-medium bg-blue-100 text-blue-700 rounded-full"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <div className="prose prose-sm max-w-none mb-6">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.content}</ReactMarkdown>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-gray-200">
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <span>{format(new Date(post.created_at), 'MMM dd, yyyy HH:mm')}</span>
              <span className="flex items-center gap-1">
                <Eye className="w-4 h-4" />
                {post.views_count} views
              </span>
            </div>
            <button
              onClick={toggleLike}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                isLiked
                  ? 'bg-red-50 text-red-600 hover:bg-red-100'
                  : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Heart className={`w-5 h-5 ${isLiked ? 'fill-red-600' : ''}`} />
              {post.likes_count}
            </button>
          </div>
        </div>

        {/* Comments */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Comments ({comments.length})
          </h2>

          <div className="space-y-4 mb-6">
            {comments.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">No comments yet. Be the first to comment!</p>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="flex gap-4 pb-4 border-b border-gray-200 last:border-0">
                  <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-900">User</span>
                      <span className="text-xs text-gray-500">
                        {format(new Date(comment.created_at), 'MMM dd, yyyy HH:mm')}
                      </span>
                    </div>
                    <div className="prose prose-sm max-w-none mb-2">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{comment.content}</ReactMarkdown>
                    </div>
                    <button
                      onClick={() => toggleCommentLike(comment.id)}
                      className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                        userCommentLikes.has(comment.id)
                          ? 'text-red-600 hover:bg-red-50'
                          : 'text-gray-500 hover:bg-gray-50'
                      }`}
                    >
                      <Heart className={`w-3 h-3 ${userCommentLikes.has(comment.id) ? 'fill-red-600' : ''}`} />
                      <span className="text-xs">{comment.likes_count}</span>
                    </button>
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
                placeholder="Write a comment... (Markdown supported)"
                className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 resize-none font-mono text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">
                Supports Markdown: **bold**, *italic*, `code`, etc.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                Post Comment
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

