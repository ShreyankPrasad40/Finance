'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'
import { ForumPost, ForumLike } from '@/lib/types'
import { format } from 'date-fns'
import { Plus, Search, Pin, Heart, MessageSquare, Eye } from 'lucide-react'
import Link from 'next/link'

const AVAILABLE_TAGS = ['Finance', 'Tax', 'Invoice']

export default function ForumPage() {
  const { user } = useAuth()
  const [posts, setPosts] = useState<ForumPost[]>([])
  const [filteredPosts, setFilteredPosts] = useState<ForumPost[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    tags: [] as string[],
  })
  const [userLikes, setUserLikes] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (user) {
      fetchPosts()
      fetchUserLikes()
    }
  }, [user])

  useEffect(() => {
    filterPosts()
  }, [posts, searchTerm, selectedTag])

  const fetchPosts = async () => {
    if (!user) return

    const { data, error } = await supabase
      .from('forum_posts')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching posts:', error)
    } else {
      setPosts(data || [])
    }
    setLoading(false)
  }

  const fetchUserLikes = async () => {
    if (!user) return

    const { data } = await supabase
      .from('forum_likes')
      .select('post_id')
      .eq('user_id', user.id)
      .not('post_id', 'is', null)

    if (data) {
      setUserLikes(new Set(data.map((like) => like.post_id!)))
    }
  }

  const filterPosts = () => {
    let filtered = posts

    if (searchTerm) {
      filtered = filtered.filter(
        (p) =>
          p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          p.content.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    if (selectedTag) {
      filtered = filtered.filter((p) => p.tags.includes(selectedTag))
    }

    setFilteredPosts(filtered)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    try {
      const { error } = await supabase.from('forum_posts').insert({
        user_id: user.id,
        title: formData.title,
        content: formData.content,
        tags: formData.tags,
      })

      if (error) throw error

      await fetchPosts()
      setShowModal(false)
      setFormData({
        title: '',
        content: '',
        tags: [],
      })
    } catch (error) {
      console.error('Error creating post:', error)
      alert('Error creating post. Please try again.')
    }
  }

  const toggleLike = async (postId: string) => {
    if (!user) return

    const isLiked = userLikes.has(postId)

    try {
      if (isLiked) {
        const { error } = await supabase
          .from('forum_likes')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', user.id)

        if (!error) {
          setUserLikes((prev) => {
            const newSet = new Set(prev)
            newSet.delete(postId)
            return newSet
          })
          await fetchPosts()
        }
      } else {
        const { error } = await supabase.from('forum_likes').insert({
          post_id: postId,
          user_id: user.id,
        })

        if (!error) {
          setUserLikes((prev) => new Set(prev).add(postId))
          await fetchPosts()
        }
      }
    } catch (error) {
      console.error('Error toggling like:', error)
    }
  }

  const togglePin = async (postId: string) => {
    const post = posts.find((p) => p.id === postId)
    if (!post) return

    try {
      const { error } = await supabase
        .from('forum_posts')
        .update({ is_pinned: !post.is_pinned })
        .eq('id', postId)

      if (!error) {
        await fetchPosts()
      }
    } catch (error) {
      console.error('Error toggling pin:', error)
    }
  }

  const toggleTag = (tag: string) => {
    if (formData.tags.includes(tag)) {
      setFormData({ ...formData, tags: formData.tags.filter((t) => t !== tag) })
    } else {
      setFormData({ ...formData, tags: [...formData.tags, tag] })
    }
  }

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

  // Separate pinned and regular posts
  const pinnedPosts = filteredPosts.filter((p) => p.is_pinned)
  const regularPosts = filteredPosts.filter((p) => !p.is_pinned)

  return (
    <div className="ml-0 sm:ml-72 pt-14 sm:pt-16 min-h-screen bg-gray-50 dark:bg-gray-900 page-transition">
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Forum</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Ask questions and share knowledge</p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Post
          </button>
        </div>

        {/* Search and Filters */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search posts..."
                className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setSelectedTag(null)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  selectedTag === null
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All
              </button>
              {AVAILABLE_TAGS.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    selectedTag === tag
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Posts List */}
        {filteredPosts.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-12 text-center">
            <MessageSquare className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 dark:text-gray-400 font-medium">No posts found</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {searchTerm || selectedTag ? 'Try adjusting your search' : 'Be the first to post!'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Pinned Posts */}
            {pinnedPosts.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Pin className="w-4 h-4" />
                  Pinned Posts
                </h2>
                <div className="space-y-3">
                  {pinnedPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      isLiked={userLikes.has(post.id)}
                      onLike={() => toggleLike(post.id)}
                      onPin={() => togglePin(post.id)}
                      canPin={true}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Regular Posts */}
            {regularPosts.length > 0 && (
              <div>
                {pinnedPosts.length > 0 && (
                  <h2 className="text-sm font-semibold text-gray-700 mb-3">All Posts</h2>
                )}
                <div className="space-y-3">
                  {regularPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      isLiked={userLikes.has(post.id)}
                      onLike={() => toggleLike(post.id)}
                      onPin={() => togglePin(post.id)}
                      canPin={true}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Create Post Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Create New Post</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500"
                    placeholder="What's your question?"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Content * (Markdown supported)</label>
                  <textarea
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    required
                    rows={10}
                    className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 font-mono text-sm"
                    placeholder="Write your post content here. You can use Markdown formatting..."
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Supports Markdown: **bold**, *italic*, `code`, # headings, - lists, etc.
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Tags</label>
                  <div className="flex gap-2 flex-wrap">
                    {AVAILABLE_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                          formData.tags.includes(tag)
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex justify-end space-x-4 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false)
                      setFormData({
                        title: '',
                        content: '',
                        tags: [],
                      })
                    }}
                    className="px-6 py-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                  >
                    Post
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function PostCard({
  post,
  isLiked,
  onLike,
  onPin,
  canPin,
}: {
  post: ForumPost
  isLiked: boolean
  onLike: () => void
  onPin: () => void
  canPin: boolean
}) {
  return (
    <Link
      href={`/dashboard/forum/${post.id}`}
      className="block bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 hover:shadow-lg transition-all"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            {post.is_pinned && (
              <Pin className="w-4 h-4 text-yellow-600 fill-yellow-600" />
            )}
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{post.title}</h3>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2 mb-3">{post.content.substring(0, 200)}...</p>
          <div className="flex items-center gap-2 flex-wrap">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-700 rounded-full"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
          <span>{format(new Date(post.created_at), 'MMM dd, yyyy')}</span>
          <span className="flex items-center gap-1">
            <Eye className="w-4 h-4" />
            {post.views_count}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={(e) => {
              e.preventDefault()
              onLike()
            }}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors ${
              isLiked
                ? 'bg-red-50 text-red-600 hover:bg-red-100'
                : 'bg-gray-50 text-gray-600 dark:text-gray-400 hover:bg-gray-100'
            }`}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-red-600' : ''}`} />
            {post.likes_count}
          </button>
          <span className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
            <MessageSquare className="w-4 h-4" />
            {post.comments_count}
          </span>
          {canPin && (
            <button
              onClick={(e) => {
                e.preventDefault()
                onPin()
              }}
              className={`p-1.5 rounded-lg transition-colors ${
                post.is_pinned
                  ? 'text-yellow-600 hover:bg-yellow-50'
                  : 'text-gray-400 hover:bg-gray-100'
              }`}
            >
              <Pin className={`w-4 h-4 ${post.is_pinned ? 'fill-yellow-600' : ''}`} />
            </button>
          )}
        </div>
      </div>
    </Link>
  )
}

