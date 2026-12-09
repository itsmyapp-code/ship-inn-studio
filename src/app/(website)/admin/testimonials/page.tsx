'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import AdminHelpButton from '@/components/AdminHelpButton'
import { Testimonial } from '@/lib/testimonials'

export default function AdminTestimonialsPage() {
  const [items, setItems] = useState<Testimonial[]>([])
  const [stats, setStats] = useState({
    total: 0,
    published: 0,
    pending: 0,
    archived: 0,
    averageRating: 5.0
  })
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'published' | 'archived'>('pending')
  const [isLoading, setIsLoading] = useState(true)
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Passcode Authentication state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false)
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true)
  const [passcode, setPasscode] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [isLoggingIn, setIsLoggingIn] = useState(false)

  // GitHub Token Configuration Modal
  const [isTokenModalOpen, setIsTokenModalOpen] = useState(false)
  const [tokenInput, setTokenInput] = useState('')
  const [isSavingToken, setIsSavingToken] = useState(false)
  const [tokenConfigured, setTokenConfigured] = useState<boolean>(false)

  // Add/Edit Review Modal state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<Testimonial | null>(null)
  const [formName, setFormName] = useState('')
  const [formLocation, setFormLocation] = useState('')
  const [formRating, setFormRating] = useState(5)
  const [formStayDate, setFormStayDate] = useState('')
  const [formTitle, setFormTitle] = useState('')
  const [formContent, setFormContent] = useState('')
  const [formSource, setFormSource] = useState<'google' | 'tripadvisor' | 'direct_submission' | 'in_person'>('google')
  const [formStatus, setFormStatus] = useState<'published' | 'pending' | 'archived' | 'draft'>('published')
  const [formStayType, setFormStayType] = useState<string>('Stay')
  const [formPhotos, setFormPhotos] = useState<string[]>([])
  const [formVerified, setFormVerified] = useState(true)
  const [expandedAdminReviews, setExpandedAdminReviews] = useState<Record<string, boolean>>({})
  const [isSaving, setIsSaving] = useState(false)

  // Deleting & External Sync state
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [isSyncingExternal, setIsSyncingExternal] = useState(false)
  const [hasAutoSynced, setHasAutoSynced] = useState(false)
  const [isLockHovered, setIsLockHovered] = useState(false)

  const handleSyncExternal = async () => {
    setIsSyncingExternal(true)
    setActionMessage(null)
    try {
      const res = await fetch('/api/testimonials/sync-external', { method: 'POST' })
      const data = await res.json()
      if (res.ok && data.success) {
        if (data.added > 0) {
          setActiveTab('pending')
          setActionMessage({
            type: 'success',
            text: `Imported ${data.added} new review${data.added === 1 ? '' : 's'} into Pending Approval (${data.googleAdded} Google, ${data.tripAdvisorAdded} TripAdvisor). Review & click Approve to publish live!`
          })
        } else {
          setActionMessage({
            type: 'success',
            text: `All caught up — checked Google (${data.googleFound}) & TripAdvisor (${data.tripAdvisorFound}), no new reviews to import.`
          })
        }
        await fetchItems()
      } else {
        setActionMessage({ type: 'error', text: data.error || 'Could not sync external reviews.' })
      }
    } catch {
      setActionMessage({ type: 'error', text: 'Connection error while syncing Google & TripAdvisor reviews.' })
    } finally {
      setIsSyncingExternal(false)
    }
  }

  // Check auth session on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/admin-auth')
        const data = await res.json()
        setIsAuthenticated(Boolean(data.authenticated))
      } catch {
        setIsAuthenticated(false)
      } finally {
        setIsCheckingAuth(false)
      }
    }

    const checkToken = async () => {
      try {
        const res = await fetch('/api/admin-token')
        const data = await res.json()
        setTokenConfigured(Boolean(data.configured))
      } catch {
        setTokenConfigured(false)
      }
    }

    checkAuth()
    checkToken()
  }, [])

  const fetchItems = async () => {
    setIsLoading(true)
    try {
      const res = await fetch(`/api/testimonials?status=${activeTab}`)
      const data = await res.json()
      if (data.success) {
        setItems(data.items || [])
        if (data.stats) {
          setStats(data.stats)
        }
      }
    } catch (err) {
      console.error('Failed to load testimonials:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (isAuthenticated) {
      fetchItems()
    }
  }, [activeTab, isAuthenticated])

  // Auto-check Google & TripAdvisor once per visit when Admin Testimonials opens (only commits if new reviews exist)
  useEffect(() => {
    if (!isAuthenticated || hasAutoSynced) return
    setHasAutoSynced(true)
    fetch('/api/testimonials/sync-external', { method: 'POST' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && data.added > 0) {
          setActionMessage({
            type: 'success',
            text: `Auto-imported ${data.added} new review${data.added === 1 ? '' : 's'} into Pending Approval (${data.googleAdded} Google, ${data.tripAdvisorAdded} TripAdvisor).`
          })
          fetchItems()
        }
      })
      .catch(() => {})
  }, [isAuthenticated, hasAutoSynced])

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoggingIn(true)
    setAuthError(null)

    try {
      const res = await fetch('/api/admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode })
      })
      const data = await res.json()
      if (data.success) {
        setIsAuthenticated(true)
      } else {
        setAuthError(data.error || 'Incorrect passcode.')
      }
    } catch {
      setAuthError('Connection error. Please try again.')
    } finally {
      setIsLoggingIn(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/admin-auth', { method: 'DELETE' })
    setIsAuthenticated(false)
  }

  const handleSaveToken = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSavingToken(true)
    try {
      const res = await fetch('/api/admin-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tokenInput })
      })
      const data = await res.json()
      if (data.success) {
        setTokenConfigured(true)
        setIsTokenModalOpen(false)
        setTokenInput('')
        setActionMessage({ type: 'success', text: data.message })
      } else {
        alert(data.error || 'Failed to save token.')
      }
    } catch (err) {
      alert('Error connecting token.')
    } finally {
      setIsSavingToken(false)
    }
  }

  const openAddModal = () => {
    setEditingItem(null)
    setFormName('')
    setFormLocation('')
    setFormRating(5)
    setFormStayDate('')
    setFormTitle('')
    setFormContent('')
    setFormStayType('Stay')
    setFormPhotos([])
    setFormSource('google')
    setFormStatus('published')
    setFormVerified(true)
    setIsModalOpen(true)
  }

  const openEditModal = (item: Testimonial) => {
    setEditingItem(item)
    setFormName(item.name || '')
    setFormLocation(item.location || '')
    setFormRating(item.rating || 5)
    setFormStayDate(item.stayOrVisitDate || item.visitDate || '')
    setFormTitle(item.title || '')
    setFormContent(item.reviewText || item.content || '')
    setFormStayType(item.stayType || 'Stay')
    setFormPhotos(item.photos ? [...item.photos] : [])
    setFormSource(item.source || 'direct_submission')
    setFormStatus(item.status || 'published')
    setFormVerified(Boolean(item.verifiedStay || item.verified))
    setIsModalOpen(true)
  }

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setActionMessage(null)

    try {
      if (editingItem) {
        const res = await fetch('/api/testimonials', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingItem.id,
            name: formName,
            location: formLocation,
            rating: formRating,
            stayOrVisitDate: formStayDate,
            stayType: formStayType,
            title: formTitle,
            content: formContent,
            reviewText: formContent,
            status: formStatus,
            verifiedStay: formVerified,
            photos: formPhotos
          })
        })
        const data = await res.json()
        if (data.success) {
          setActionMessage({ type: 'success', text: `Review from "${formName}" updated successfully!` })
          setIsModalOpen(false)
          fetchItems()
        } else {
          throw new Error(data.error || 'Failed to update review.')
        }
      } else {
        const res = await fetch('/api/testimonials', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: formName,
            location: formLocation,
            rating: formRating,
            stayOrVisitDate: formStayDate,
            stayType: formStayType,
            title: formTitle,
            content: formContent,
            photos: formPhotos,
            source: formSource,
            status: formStatus,
            verifiedStay: formVerified
          })
        })
        const data = await res.json()
        if (data.success) {
          setActionMessage({
            type: 'success',
            text: `Review from "${formName}" has been added and saved live!`
          })
          setIsModalOpen(false)
          fetchItems()
        } else {
          throw new Error(data.error || 'Failed to add review.')
        }
      }
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Error saving review' })
    } finally {
      setIsSaving(false)
    }
  }

  const handleApprove = async (id: string, name: string) => {
    try {
      const res = await fetch('/api/testimonials', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: 'published' })
      })
      const data = await res.json()
      if (data.success) {
        setActionMessage({ type: 'success', text: `Review from "${name}" approved & published live!` })
        fetchItems()
      } else {
        throw new Error(data.error)
      }
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to approve review' })
    }
  }

  const handleArchive = async (id: string, name: string) => {
    try {
      const res = await fetch('/api/testimonials', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: 'archived' })
      })
      const data = await res.json()
      if (data.success) {
        setActionMessage({ type: 'success', text: `Review from "${name}" archived.` })
        fetchItems()
      } else {
        throw new Error(data.error)
      }
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to archive review' })
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to permanently delete the review from "${name}"?`)) {
      return
    }

    setDeletingId(id)
    try {
      const res = await fetch(`/api/testimonials?id=${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (data.success) {
        setActionMessage({ type: 'success', text: `Review from "${name}" deleted.` })
        fetchItems()
      } else {
        throw new Error(data.error)
      }
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to delete review' })
    } finally {
      setDeletingId(null)
    }
  }

  // 1. Passcode Screen if not logged in (Light Mode + Red Closed Padlock)
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <p className="text-slate-600 text-sm font-medium">Checking admin session...</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-lg border border-slate-200 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold uppercase tracking-wider mb-4">
            <svg className="w-3.5 h-3.5 text-red-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Locked • Testimonials Admin</span>
          </div>
          <h2 className="text-2xl font-serif font-bold text-slate-900">The Ship Inn</h2>
          <p className="text-slate-500 text-xs mt-2 mb-6">
            Enter your admin passcode to manage guest reviews and testimonials.
          </p>

          <form onSubmit={handlePasscodeSubmit} className="space-y-4">
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter admin passcode"
              className="w-full px-4 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-2xl text-center text-base tracking-wider focus:outline-none focus:bg-white focus:border-blue-600 transition"
              autoFocus
            />
            {authError && <p className="text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2 text-xs font-semibold">{authError}</p>}
            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3.5 bg-[#1877F2] hover:bg-blue-700 text-white font-bold rounded-xl transition shadow-md text-sm cursor-pointer"
            >
              {isLoggingIn ? 'Checking...' : 'Unlock Testimonials'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  // 2. Full Admin Dashboard (Clean Light Mode + Large Green Open / Red Closed Padlock)
  return (
    <div className="min-h-screen bg-slate-100 font-sans">
      {/* Live Site Status Banner */}
      <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 text-white px-4 py-2.5 border-b border-emerald-800 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="bg-white text-emerald-900 font-extrabold px-2.5 py-0.5 rounded text-[11px] uppercase tracking-wider">
              LIVE SITE
            </span>
            <span className="font-semibold">
              Only approved reviews publish to the Homepage &amp; /reviews — use Sync Google &amp; TripAdvisor to pull new reviews into Pending Approval.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/review"
              target="_blank"
              className="bg-white/15 hover:bg-white/25 text-white font-bold px-3 py-1 rounded-lg text-xs transition"
            >
              Guest /review Form ↗
            </Link>
            <Link
              href="/reviews"
              target="_blank"
              className="bg-white hover:bg-emerald-50 text-emerald-900 font-bold px-3 py-1 rounded-lg text-xs transition"
            >
              View Live Reviews ↗
            </Link>
          </div>
        </div>
      </div>

      {/* Clean Light-Mode Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/images/the_ship_inn2.webp" alt="The Ship Inn" className="h-9 w-auto shrink-0" />
            <div>
              <span className="font-extrabold text-base text-slate-900 tracking-tight block leading-tight">
                Guest Testimonials
              </span>
              <span className="text-[11px] text-slate-500 font-medium">The Ship Inn, Porlock Weir</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <AdminHelpButton topic="testimonials" />
            <Link
              href="/admin"
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-white font-bold transition flex items-center gap-1"
            >
              <span>←</span>
              <span>Admin Home</span>
            </Link>
            <Link
              href="/staff"
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 font-semibold transition flex items-center"
            >
              Create Post
            </Link>
            <Link
              href="/admin/menus"
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-semibold transition flex items-center"
            >
              Menus
            </Link>
            <Link
              href="/admin/gallery"
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-semibold transition flex items-center"
            >
              Gallery
            </Link>
            <button
              onClick={() => setIsTokenModalOpen(true)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl font-semibold transition flex items-center gap-1.5 border cursor-pointer ${
                tokenConfigured
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${tokenConfigured ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`}></span>
              <span>{tokenConfigured ? 'Sync Active' : 'Setup Sync'}</span>
            </button>

            {/* Large Visual Padlock Button: Green Open when unlocked, Red Closed on hover/lock */}
            <button
              type="button"
              onMouseEnter={() => setIsLockHovered(true)}
              onMouseLeave={() => setIsLockHovered(false)}
              onClick={handleLogout}
              title="Unlocked — Click to lock Admin Portal"
              aria-label="Lock Admin Portal"
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border-2 font-bold text-xs transition-all flex items-center gap-2 cursor-pointer shadow-xs ${
                isLockHovered
                  ? 'bg-red-50 border-red-400 text-red-600'
                  : 'bg-emerald-50 border-emerald-400 text-emerald-700'
              }`}
            >
              {isLockHovered ? (
                <>
                  <svg className="w-5 h-5 text-red-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <span>Lock</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 text-emerald-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                  </svg>
                  <span className="hidden sm:inline">Unlocked</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Title & Add Button */}
        <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Guest Reviews &amp; Testimonials</h1>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              Approve incoming guest reviews, add Google/TripAdvisor quotes, or manage live testimonials.
            </p>
          </div>
          <button
            onClick={openAddModal}
            className="bg-[#1877F2] hover:bg-blue-700 text-white font-bold text-sm px-5 py-3 rounded-xl shadow-sm hover:shadow transition inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <span className="text-lg leading-none">+</span>
            <span>Add Review</span>
          </button>
        </div>

        {/* Action Message Alert */}
        {actionMessage && (
          <div
            className={`p-4 rounded-2xl text-sm mb-6 flex items-center justify-between shadow-sm ${
              actionMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            <span>{actionMessage.text}</span>
            <button
              onClick={() => setActionMessage(null)}
              className="text-xs font-bold uppercase tracking-wider underline ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Stats Dashboard */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Total Reviews
            </span>
            <span className="text-3xl font-serif font-bold text-slate-900">{stats.total}</span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs font-bold text-amber-600 uppercase tracking-wider block mb-1">
              Pending Approval
            </span>
            <span className="text-3xl font-serif font-bold text-amber-600">{stats.pending}</span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider block mb-1">
              Published Live
            </span>
            <span className="text-3xl font-serif font-bold text-emerald-600">{stats.published}</span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Average Rating
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-serif font-bold text-slate-900">{stats.averageRating}</span>
              <span className="text-amber-500 text-lg">★</span>
            </div>
          </div>
        </div>

        {/* Tab Filters + Sync External Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 mb-6 pb-3">
          <div className="flex items-center space-x-2 overflow-x-auto">
            {(['pending', 'published', 'archived', 'all'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition whitespace-nowrap cursor-pointer ${
                  activeTab === tab
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {tab === 'pending'
                  ? `Pending Approval (${stats.pending})`
                  : tab === 'published'
                  ? `Published Live (${stats.published})`
                  : tab === 'archived'
                  ? `Archived (${stats.archived})`
                  : `All Reviews (${stats.total})`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSyncExternal}
            disabled={isSyncingExternal}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold transition shadow-xs cursor-pointer inline-flex items-center gap-1.5 shrink-0"
          >
            <span>{isSyncingExternal ? '⏳' : '🔄'}</span>
            <span>{isSyncingExternal ? 'Checking Google & TripAdvisor...' : 'Sync Google & TripAdvisor'}</span>
          </button>
        </div>

        {/* Review List */}
        {isLoading ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-slate-500 text-sm">Loading reviews...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
            <div className="text-4xl mb-3">📜</div>
            <h3 className="text-lg font-serif font-bold text-slate-800">No {activeTab} reviews found</h3>
            <p className="text-slate-500 text-sm mt-1 max-w-md mx-auto">
              {activeTab === 'pending'
                ? 'There are currently no guest submissions waiting for approval.'
                : 'Click "+ Add Review Manually" above to transcribe reviews from Google, TripAdvisor, or your guestbook.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between hover:border-slate-300 transition"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                        item.status === 'published'
                          ? 'bg-emerald-100 text-emerald-800'
                          : item.status === 'pending'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.status}
                    </span>
                    {item.stayType && (
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full border border-slate-200">
                        {item.stayType}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 font-medium">
                      via {item.source?.replace('_', ' ') || 'direct'}
                    </span>
                  </div>

                  <div className="flex items-center text-amber-400 mb-2">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <span key={s} className="text-base">
                        {s <= item.rating ? '★' : '☆'}
                      </span>
                    ))}
                  </div>

                  {item.title && (
                    <h4 className="font-serif font-bold text-slate-900 text-base mb-1">
                      &ldquo;{item.title}&rdquo;
                    </h4>
                  )}
                  <div className="mb-4">
                    <p
                      className={`text-slate-600 text-xs sm:text-sm leading-relaxed ${
                        expandedAdminReviews[item.id] ? 'whitespace-pre-line' : 'line-clamp-4'
                      }`}
                    >
                      {item.content || item.reviewText}
                    </p>
                    {((item.content || item.reviewText || '').length > 180) && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedAdminReviews((prev) => ({
                            ...prev,
                            [item.id]: !prev[item.id]
                          }))
                        }
                        className="text-[11px] font-bold text-amber-800 hover:text-amber-900 mt-1 cursor-pointer transition inline-flex items-center gap-1"
                      >
                        {expandedAdminReviews[item.id] ? 'Show less ↑' : 'Read full text ↓'}
                      </button>
                    )}
                  </div>

                  {/* Attached Photos in Admin Card */}
                  {item.photos && item.photos.length > 0 && (
                    <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-100">
                      {item.photos.map((photo, pIdx) => (
                        <a
                          key={pIdx}
                          href={photo}
                          target="_blank"
                          rel="noreferrer"
                          className="relative w-16 h-12 rounded-lg overflow-hidden border border-slate-200 block group"
                        >
                          <img
                            src={photo}
                            alt="Attached guest photo"
                            className="w-full h-full object-cover group-hover:scale-105 transition"
                          />
                        </a>
                      ))}
                      <span className="text-[11px] text-slate-400">
                        {item.photos.length} photo{item.photos.length > 1 ? 's' : ''} attached
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <div className="text-xs text-slate-700 font-bold mb-3">
                    {item.name}
                    {item.location && <span className="font-normal text-slate-400"> • {item.location}</span>}
                    {item.stayOrVisitDate && (
                      <span className="font-normal text-slate-400"> ({item.stayOrVisitDate})</span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      {item.status !== 'published' && (
                        <button
                          onClick={() => handleApprove(item.id, item.name)}
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {item.status === 'published' && (
                        <button
                          onClick={() => handleArchive(item.id, item.name)}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition cursor-pointer"
                        >
                          Archive
                        </button>
                      )}
                      <button
                        onClick={() => openEditModal(item)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>

                    <button
                      onClick={() => handleDelete(item.id, item.name)}
                      disabled={deletingId === item.id}
                      className="px-2 py-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-lg transition cursor-pointer font-medium"
                    >
                      {deletingId === item.id ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* GitHub Token Modal for Master Setup */}
      {isTokenModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl">
            <h3 className="text-xl font-serif font-bold text-slate-900">Configure GitHub Live Sync</h3>
            <p className="text-slate-600 text-xs sm:text-sm mt-1 mb-4">
              Connect your GitHub Personal Access Token once so that all review updates and approvals commit straight to the website repository without relying on Vercel settings.
            </p>

            <form onSubmit={handleSaveToken} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  GitHub Personal Access Token (starts with ghp_)
                </label>
                <input
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTokenModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingToken}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow cursor-pointer"
                >
                  {isSavingToken ? 'Testing & Connecting...' : 'Connect & Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Review Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto font-sans">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl my-8 font-sans">
            <h3 className="text-2xl font-serif font-bold text-slate-900 mb-1">
              {editingItem ? 'Edit Review' : 'Add Review Manually'}
            </h3>
            <p className="text-slate-500 text-xs mb-6">
              Transcribe reviews directly from Google, TripAdvisor, or guestbooks.
            </p>

            <form onSubmit={handleSaveModal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Guest Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. John &amp; Mary Smith"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Location (Optional)</label>
                  <input
                    type="text"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="e.g. Bristol, London, Local"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Star Rating</label>
                  <select
                    value={formRating}
                    onChange={(e) => setFormRating(Number(e.target.value))}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                  >
                    <option value={5}>5 Stars ★★★★★</option>
                    <option value={4}>4 Stars ★★★★☆</option>
                    <option value={3}>3 Stars ★★★☆☆</option>
                    <option value={2}>2 Stars ★★☆☆☆</option>
                    <option value={1}>1 Star ★☆☆☆☆</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={formStayType}
                    onChange={(e) => setFormStayType(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                  >
                    <option value="Stay">Cabins / Stay</option>
                    <option value="Dine">Galley Dining</option>
                    <option value="Drink & Fire">Pub & Fireside</option>
                    <option value="Walking / Dog Break">Dog / Walking</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Source</label>
                  <select
                    value={formSource}
                    onChange={(e) => setFormSource(e.target.value as any)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                  >
                    <option value="google">Google Review</option>
                    <option value="tripadvisor">TripAdvisor</option>
                    <option value="in_person">In Person / Guestbook</option>
                    <option value="direct_submission">Direct Submission</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                  >
                    <option value="published">Published (Live)</option>
                    <option value="pending">Pending</option>
                    <option value="archived">Archived (Hidden)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Visit / Stay Date (Optional)</label>
                <input
                  type="text"
                  value={formStayDate}
                  onChange={(e) => setFormStayDate(e.target.value)}
                  placeholder="e.g. November 2026 or Autumn 2026"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Review Headline / Title (Optional)</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Outstanding Sunday roast and cosy harbour fire"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Review Comments *</label>
                <textarea
                  required
                  rows={6}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Paste or type guest comments..."
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 leading-relaxed"
                />
              </div>

              {/* Attached Photos Management with Visual Previews and Delete Option */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Attached Guest Photos ({formPhotos.length})
                  </label>
                  {formPhotos.length > 0 && (
                    <span className="text-[11px] text-slate-400">
                      Click &ldquo;✕ Remove&rdquo; to delete a photo
                    </span>
                  )}
                </div>

                {formPhotos.length === 0 ? (
                  <div className="p-3.5 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                    No guest photos attached to this review.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {formPhotos.map((photoUrl, idx) => (
                      <div
                        key={idx}
                        className="relative bg-slate-50 rounded-xl overflow-hidden border border-slate-200 p-2 shadow-2xs"
                      >
                        <div className="relative aspect-4/3 rounded-lg overflow-hidden bg-slate-200">
                          <img
                            src={photoUrl}
                            alt={`Review photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[11px] font-mono font-semibold text-slate-600">
                            Photo {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setFormPhotos(formPhotos.filter((_, i) => i !== idx))
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-bold transition cursor-pointer"
                            title="Delete this photo from the review"
                          >
                            <span>✕</span>
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="verifiedStay"
                  checked={formVerified}
                  onChange={(e) => setFormVerified(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <label htmlFor="verifiedStay" className="text-xs text-slate-600 font-medium">
                  Mark as &ldquo;Verified Stay / Visit&rdquo;
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingItem ? 'Update Review' : 'Save & Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
