'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import { upload } from '@vercel/blob/client'
import AdminHelpButton from '@/components/AdminHelpButton'
import {
  CAMPAIGN_PRESETS,
  buildEmailDraftFromCalendarMonth,
  renderBrandedEmailHtml,
  type CampaignDraft,
  type CampaignTemplateId
} from '@/lib/emailTemplates'
import { getPublishedCalendarMonths } from '@/data/calendarMonths'

interface SavedDraftItem {
  id: string
  name: string
  updatedAt: string
  draft: CampaignDraft
}

interface ResendStatus {
  configured: boolean
  hasAudience?: boolean
  domainVerified: boolean
  domainName?: string | null
  fromAddress: string
  subscriberCount: number
  localsCount?: number
  hasLocalsSegment?: boolean
  globalContactCount?: number
  broadcastsEnabled?: boolean
}

interface HeroPresetItem {
  label: string
  url: string
  linkUrl?: string
  caption?: string
}

const HERO_PRESETS: HeroPresetItem[] = [
  {
    label: '🎬 Merry Christmas Video',
    url: 'https://www.theshipinnporlockweir.co.uk/videos/merry-christmas-video-thumb.jpg',
    linkUrl:
      'https://www.theshipinnporlockweir.co.uk/watch?v=%2Fvideos%2Fmerry-christmas-ship-inn.mp4&title=Merry%20Christmas%20from%20The%20Ship%20Inn&poster=%2Fvideos%2Fmerry-christmas-poster.jpg',
    caption: 'Tap above to watch our festive video from Porlock Weir'
  },
  {
    label: '🎄 Santa / Christmas',
    url: 'https://www.theshipinnporlockweir.co.uk/videos/santa-poster.jpg',
    linkUrl: 'https://www.theshipinnporlockweir.co.uk/christmas',
    caption: 'Tap above to explore Christmas at The Ship Inn'
  },
  {
    label: '🎸 ShipWreck Play Video',
    url: 'https://www.theshipinnporlockweir.co.uk/videos/shipwreck-email-hero.jpg',
    linkUrl: 'https://www.theshipinnporlockweir.co.uk/demo-shipwreck-7924',
    caption: 'Tap above to watch the promo video'
  },
  {
    label: '🔥 Cosy Fireplace',
    url: 'https://www.theshipinnporlockweir.co.uk/videos/ship-inn-fireplace-thumb.jpg'
  },
  {
    label: "📜 The Ship's Log",
    url: 'https://www.theshipinnporlockweir.co.uk/icons/the-ships-log.jpg'
  }
]

export default function CampaignStudioClient() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [status, setStatus] = useState<ResendStatus | null>(null)

  const [draft, setDraft] = useState<CampaignDraft>(CAMPAIGN_PRESETS.blank)
  const [savedDrafts, setSavedDrafts] = useState<SavedDraftItem[]>([])
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null)
  const [showDraftsPanel, setShowDraftsPanel] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop')
  const [testEmail, setTestEmail] = useState('')
  const [sendingTest, setSendingTest] = useState(false)
  const [sendingBroadcast, setSendingBroadcast] = useState(false)
  const [audienceTarget, setAudienceTarget] = useState<'all' | 'locals'>('all')
  const [lastTestedDraftSig, setLastTestedDraftSig] = useState<string | null>(null)
  const [testApprovedByStaff, setTestApprovedByStaff] = useState(false)
  const [syncingContacts, setSyncingContacts] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [uploadingGallery, setUploadingGallery] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const videoInputRef = useRef<HTMLInputElement | null>(null)
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null)
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null)

  const applyTextFormat = (mode: 'bold' | 'italic' | 'underline' | 'heading' | 'bullet') => {
    const el = bodyTextareaRef.current
    const current = draft.bodyParagraphs || ''
    if (!el) return
    const start = el.selectionStart ?? current.length
    const end = el.selectionEnd ?? current.length
    const selected = current.slice(start, end)
    let replacement = ''
    let cursorOffset = 0

    if (mode === 'bold') {
      const inner = selected || 'bold text'
      replacement = `**${inner}**`
      cursorOffset = replacement.length
    } else if (mode === 'italic') {
      const inner = selected || 'italic text'
      replacement = `*${inner}*`
      cursorOffset = replacement.length
    } else if (mode === 'underline') {
      const inner = selected || 'underlined text'
      replacement = `__${inner}__`
      cursorOffset = replacement.length
    } else if (mode === 'heading') {
      const inner = selected || 'Section Heading'
      const prefix = start > 0 && current[start - 1] !== '\n' ? '\n\n## ' : '## '
      replacement = `${prefix}${inner}`
      cursorOffset = replacement.length
    } else if (mode === 'bullet') {
      const lines = (selected || 'Bullet point').split('\n').map((l) => (l.startsWith('- ') ? l : `- ${l}`))
      const prefix = start > 0 && current[start - 1] !== '\n' ? '\n' : ''
      replacement = `${prefix}${lines.join('\n')}`
      cursorOffset = replacement.length
    }

    const updated = current.slice(0, start) + replacement + current.slice(end)
    setDraft((prev) => ({ ...prev, bodyParagraphs: updated }))
    setTimeout(() => {
      el.focus()
      el.setSelectionRange(start + cursorOffset, start + cursorOffset)
    }, 20)
  }
  const [useSchedule, setUseSchedule] = useState(false)
  const [scheduledAt, setScheduledAt] = useState('')
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const compressImageForEmail = (file: File): Promise<Blob> => {
    return new Promise((resolve) => {
      const img = new Image()
      const objectUrl = URL.createObjectURL(file)
      img.onload = () => {
        URL.revokeObjectURL(objectUrl)
        const maxWidth = 1200
        let { width, height } = img
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width)
          width = maxWidth
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(file)
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        canvas.toBlob(
          (blob) => {
            resolve(blob || file)
          },
          'image/jpeg',
          0.86
        )
      }
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        resolve(file)
      }
      img.src = objectUrl
    })
  }

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingImage(true)
    setFeedback(null)

    try {
      const optimizedBlob = await compressImageForEmail(file)
      const formData = new FormData()
      const cleanName = file.name.replace(/\.[^/.]+$/, '') + '.jpg'
      formData.append('file', optimizedBlob, cleanName)

      const res = await fetch('/api/admin/campaigns/upload-image', {
        method: 'POST',
        body: formData
      })
      const data = await res.json()

      if (res.ok && data.success && data.url) {
        setDraft((prev) => ({ ...prev, heroImageUrl: data.url }))
        setFeedback({
          type: 'success',
          text: 'Photo uploaded and optimised for Outlook, Gmail and Apple Mail.'
        })
      } else {
        setFeedback({ type: 'error', text: data.error || 'Could not upload photo.' })
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error uploading photo.' })
    } finally {
      setUploadingImage(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const extractVideoPosterWithPlayButton = (file: File): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const video = document.createElement('video')
      const objectUrl = URL.createObjectURL(file)
      video.muted = true
      video.playsInline = true
      video.preload = 'auto'

      let settled = false
      const done = (blob: Blob | null) => {
        if (settled) return
        settled = true
        URL.revokeObjectURL(objectUrl)
        resolve(blob)
      }

      const timeoutId = window.setTimeout(() => done(null), 10000)

      video.onloadeddata = () => {
        const targetTime =
          Number.isFinite(video.duration) && video.duration > 2 ? Math.min(1.5, video.duration / 4) : 0.1
        try {
          video.currentTime = targetTime
        } catch {
          video.currentTime = 0
        }
      }

      video.onseeked = () => {
        window.clearTimeout(timeoutId)
        try {
          const srcW = video.videoWidth || 1200
          const srcH = video.videoHeight || 675
          const maxW = 1200
          const scale = srcW > maxW ? maxW / srcW : 1
          const w = Math.round(srcW * scale)
          const h = Math.round(srcH * scale)

          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            done(null)
            return
          }

          ctx.drawImage(video, 0, 0, w, h)

          // Subtle vignette so the gold play button stands out cleanly in every inbox
          const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.65)
          grad.addColorStop(0, 'rgba(10, 25, 47, 0.06)')
          grad.addColorStop(1, 'rgba(10, 25, 47, 0.42)')
          ctx.fillStyle = grad
          ctx.fillRect(0, 0, w, h)

          // Navy & gold Play button circle
          const radius = Math.max(38, Math.round(Math.min(w, h) * 0.1))
          const cx = w / 2
          const cy = h / 2 - Math.round(radius * 0.12)

          ctx.save()
          ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
          ctx.shadowBlur = 18
          ctx.shadowOffsetY = 6
          ctx.beginPath()
          ctx.arc(cx, cy, radius, 0, Math.PI * 2)
          ctx.fillStyle = 'rgba(10, 25, 47, 0.88)'
          ctx.fill()
          ctx.lineWidth = Math.max(3, Math.round(radius * 0.075))
          ctx.strokeStyle = '#f59e0b'
          ctx.stroke()

          // Play triangle
          const tri = Math.round(radius * 0.44)
          ctx.beginPath()
          ctx.moveTo(cx - tri * 0.55, cy - tri * 0.95)
          ctx.lineTo(cx - tri * 0.55, cy + tri * 0.95)
          ctx.lineTo(cx + tri * 1.05, cy)
          ctx.closePath()
          ctx.fillStyle = '#fcd34d'
          ctx.fill()

          // WATCH VIDEO pill
          const pillW = Math.round(radius * 3.6)
          const pillH = Math.round(radius * 0.62)
          const pillX = cx - pillW / 2
          const pillY = cy + radius + Math.round(radius * 0.28)
          const pillR = pillH / 2

          ctx.beginPath()
          ctx.moveTo(pillX + pillR, pillY)
          ctx.lineTo(pillX + pillW - pillR, pillY)
          ctx.quadraticCurveTo(pillX + pillW, pillY, pillX + pillW, pillY + pillR)
          ctx.quadraticCurveTo(pillX + pillW, pillY + pillH, pillX + pillW - pillR, pillY + pillH)
          ctx.lineTo(pillX + pillR, pillY + pillH)
          ctx.quadraticCurveTo(pillX, pillY + pillH, pillX, pillY + pillR)
          ctx.quadraticCurveTo(pillX, pillY, pillX + pillR, pillY)
          ctx.closePath()
          ctx.fillStyle = 'rgba(10, 25, 47, 0.9)'
          ctx.fill()
          ctx.lineWidth = 2
          ctx.strokeStyle = '#f59e0b'
          ctx.stroke()

          ctx.shadowColor = 'transparent'
          ctx.fillStyle = '#fcd34d'
          ctx.font = `bold ${Math.max(12, Math.round(pillH * 0.42))}px Arial, Helvetica, sans-serif`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText('WATCH VIDEO', cx, pillY + pillH / 2 + 1)
          ctx.restore()

          canvas.toBlob((blob) => done(blob), 'image/jpeg', 0.86)
        } catch {
          done(null)
        }
      }

      video.onerror = () => {
        window.clearTimeout(timeoutId)
        done(null)
      }

      video.src = objectUrl
    })
  }

  const handleUploadBannerVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingVideo(true)
    setFeedback(null)

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase()
      const videoBlob = await upload(`campaigns/videos/${Date.now()}-${safeName}`, file, {
        access: 'public',
        handleUploadUrl: '/api/upload-video'
      })

      let thumbUrl = draft.heroImageUrl || 'https://www.theshipinnporlockweir.co.uk/videos/merry-christmas-video-thumb.jpg'
      const posterBlob = await extractVideoPosterWithPlayButton(file)
      if (posterBlob) {
        const fd = new FormData()
        fd.append('file', posterBlob, 'video-thumbnail.jpg')
        const imgRes = await fetch('/api/admin/campaigns/upload-image', {
          method: 'POST',
          body: fd
        })
        const imgData = await imgRes.json()
        if (imgRes.ok && imgData.success && imgData.url) {
          thumbUrl = imgData.url
        }
      }

      const watchUrl = `https://www.theshipinnporlockweir.co.uk/watch?v=${encodeURIComponent(
        videoBlob.url
      )}&title=${encodeURIComponent(draft.headline || 'A Video from The Ship Inn, Porlock Weir')}&poster=${encodeURIComponent(
        thumbUrl
      )}`

      setDraft((prev) => ({
        ...prev,
        heroImageUrl: thumbUrl,
        heroLinkUrl: watchUrl,
        heroCaption: prev.heroCaption || 'Tap above to watch the video'
      }))

      setFeedback({
        type: 'success',
        text: 'Video uploaded. Your email banner now shows a Watch Video thumbnail linked to the Ship Inn video player.'
      })
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Could not upload video. Please use an MP4, MOV or WebM file.'
      })
    } finally {
      setUploadingVideo(false)
      if (videoInputRef.current) videoInputRef.current.value = ''
    }
  }

  const handleUploadGalleryPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    const existing = draft.galleryImages || []
    const slotsLeft = Math.max(0, 6 - existing.length)
    const toUpload = files.slice(0, slotsLeft)
    if (toUpload.length === 0) {
      setFeedback({ type: 'error', text: 'Maximum 6 extra gallery photos per email (remove one to add more).' })
      if (galleryFileInputRef.current) galleryFileInputRef.current.value = ''
      return
    }

    setUploadingGallery(true)
    setFeedback(null)
    const uploaded: Array<{ url: string; caption?: string; linkUrl?: string }> = []

    try {
      for (const file of toUpload) {
        const optimizedBlob = await compressImageForEmail(file)
        const formData = new FormData()
        const cleanName = file.name.replace(/\.[^/.]+$/, '') + '.jpg'
        formData.append('file', optimizedBlob, cleanName)
        const res = await fetch('/api/admin/campaigns/upload-image', {
          method: 'POST',
          body: formData
        })
        const data = await res.json()
        if (res.ok && data.success && data.url) {
          uploaded.push({
            url: data.url,
            caption: '',
            linkUrl: draft.primaryCtaUrl || 'https://www.theshipinnporlockweir.co.uk'
          })
        }
      }

      if (uploaded.length > 0) {
        setDraft((prev) => ({
          ...prev,
          galleryImages: [...(prev.galleryImages || []), ...uploaded].slice(0, 6)
        }))
        setFeedback({
          type: 'success',
          text: `Added ${uploaded.length} gallery photo${uploaded.length === 1 ? '' : 's'} in an Outlook-safe 2-column grid!`
        })
      } else {
        setFeedback({ type: 'error', text: 'Could not upload gallery photo(s).' })
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error uploading gallery photos.' })
    } finally {
      setUploadingGallery(false)
      if (galleryFileInputRef.current) galleryFileInputRef.current.value = ''
    }
  }

  const handleSyncContacts = async () => {
    setSyncingContacts(true)
    setFeedback(null)
    try {
      const res = await fetch('/api/admin/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_contacts' })
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setFeedback({ type: 'success', text: data.message })
        const statusRes = await fetch('/api/admin/campaigns')
        if (statusRes.ok) setStatus(await statusRes.json())
      } else {
        setFeedback({ type: 'error', text: data.error || 'Failed to sync contacts.' })
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error syncing contacts.' })
    } finally {
      setSyncingContacts(false)
    }
  }

  useEffect(() => {
    fetch('/api/admin-auth')
      .then((res) => res.json())
      .then((data) => {
        if (data?.authenticated) {
          setIsAuthenticated(true)
        }
      })
      .catch(() => { })
      .finally(() => setCheckingAuth(false))
  }, [])

  useEffect(() => {
    if (!isAuthenticated) return
    fetch('/api/admin/campaigns')
      .then((res) => res.json())
      .then((data) => setStatus(data))
      .catch(() => { })
    fetch('/api/admin/campaigns/drafts')
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.drafts)) {
          setSavedDrafts(data.drafts)
        }
      })
      .catch(() => { })
  }, [isAuthenticated])

  const handleSaveDraft = async (asNew = false) => {
    setSavingDraft(true)
    setFeedback(null)
    try {
      const res = await fetch('/api/admin/campaigns/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save',
          id: asNew ? undefined : activeDraftId || undefined,
          name: draft.subject.trim() || 'Untitled Campaign',
          draft
        })
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setSavedDrafts(data.drafts || [])
        setActiveDraftId(data.draft?.id || null)
        setFeedback({
          type: 'success',
          text: asNew
            ? `Saved as new draft "${data.draft?.name}"!`
            : `Draft "${data.draft?.name}" saved (${data.draft?.updatedAt})!`
        })
      } else {
        setFeedback({ type: 'error', text: data.error || 'Could not save draft.' })
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error saving draft.' })
    } finally {
      setSavingDraft(false)
    }
  }

  const handleCopyDraft = async (id: string) => {
    setFeedback(null)
    try {
      const res = await fetch('/api/admin/campaigns/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'copy', id })
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setSavedDrafts(data.drafts || [])
        if (data.draft) {
          setDraft(data.draft.draft)
          setActiveDraftId(data.draft.id)
        }
        setFeedback({ type: 'success', text: `Duplicated draft as "${data.draft?.name}"!` })
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error copying draft.' })
    }
  }

  const handleDeleteDraft = async (id: string, name: string) => {
    if (!window.confirm(`Delete saved draft "${name}"?`)) return
    setFeedback(null)
    try {
      const res = await fetch(`/api/admin/campaigns/drafts?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setSavedDrafts(data.drafts || [])
        if (activeDraftId === id) setActiveDraftId(null)
        setFeedback({ type: 'success', text: `Deleted draft "${name}".` })
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error deleting draft.' })
    }
  }

  const previewHtml = useMemo(() => renderBrandedEmailHtml(draft, false), [draft])

  const handleSelectTemplate = (id: CampaignTemplateId) => {
    setDraft(CAMPAIGN_PRESETS[id])
    setActiveDraftId(null)
    setFeedback(null)
  }

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!testEmail.trim()) return
    setSendingTest(true)
    setFeedback(null)

    try {
      const res = await fetch('/api/admin/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          testEmail: testEmail.trim(),
          draft
        })
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setLastTestedDraftSig(JSON.stringify(draft))
        setTestApprovedByStaff(false)
        setFeedback({
          type: 'success',
          text: `${data.message} — Please check your inbox, then tick the confirmation box below to unlock live sending.`
        })
      } else {
        setFeedback({ type: 'error', text: data.error || 'Could not send test email.' })
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error sending test email.' })
    } finally {
      setSendingTest(false)
    }
  }

  const handleSendBroadcast = async () => {
    const currentSig = JSON.stringify(draft)
    if (lastTestedDraftSig !== currentSig) {
      setFeedback({
        type: 'error',
        text: 'Please send a Test Email to yourself first (any edits require a fresh test email before broadcasting).'
      })
      return
    }
    if (!testApprovedByStaff) {
      setFeedback({
        type: 'error',
        text: 'Please tick the box confirming you have checked the Test Email in your inbox and it looks good.'
      })
      return
    }
    const targetCount =
      audienceTarget === 'locals' ? status?.localsCount || 0 : status?.subscriberCount || 0
    const countLabel =
      audienceTarget === 'locals'
        ? `${targetCount} Locals Only`
        : targetCount
          ? `ALL ${targetCount} subscribers`
          : 'all subscribers'
    if (useSchedule && !scheduledAt) {
      setFeedback({ type: 'error', text: 'Please pick a future date & time for the scheduled send.' })
      return
    }
    const whenText = useSchedule
      ? `scheduled for ${new Date(scheduledAt).toLocaleString('en-GB')}`
      : 'right now'
    if (
      !window.confirm(
        `FINAL CONFIRMATION: Send "${draft.subject}" to ${countLabel} (${whenText})? This will deliver a real email via Resend.`
      )
    ) {
      return
    }

    setSendingBroadcast(true)
    setFeedback(null)

    try {
      const res = await fetch('/api/admin/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'broadcast',
          draft,
          audienceTarget,
          scheduledAt: useSchedule ? new Date(scheduledAt).toISOString() : undefined
        })
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setLastTestedDraftSig(JSON.stringify(draft))
        setTestApprovedByStaff(false)
        setFeedback({
          type: 'success',
          text: `${data.message} — Please check your inbox, then tick the confirmation box below to unlock live sending.`
        })
      } else {
        setFeedback({ type: 'error', text: data.error || 'Could not send broadcast.' })
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error sending broadcast.' })
    } finally {
      setSendingBroadcast(false)
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center p-6">
        <div className="text-slate-500 text-sm font-sans animate-pulse">Checking admin session...</div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-[70vh] bg-slate-100 flex items-center justify-center p-6 font-sans">
        <div className="max-w-sm w-full bg-white rounded-3xl border border-slate-200 p-7 text-center shadow-md">
          <p className="text-2xl mb-2">🔒</p>
          <h1 className="text-xl font-bold text-slate-900 mb-2">Admin Sign-In Required</h1>
          <p className="text-xs text-slate-600 mb-5">
            Please sign in via the unified Admin Hub to access the Email Campaign Studio.
          </p>
          <Link
            href="/admin"
            className="inline-block w-full bg-slate-900 hover:bg-blue-900 text-white font-bold py-3 rounded-2xl text-sm transition"
          >
            Go to Admin Hub →
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-800 pb-16 overflow-x-hidden">
      {/* Live Site Status Banner */}
      <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 text-white px-4 py-2.5 border-b border-emerald-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="bg-white text-emerald-900 font-extrabold px-2.5 py-0.5 rounded text-[11px] uppercase tracking-wider">
              LIVE SITE
            </span>
            <span className="font-semibold">
              In-House Branded Email Campaign Studio (Resend) — Always send a Test Email first before live broadcasting.
            </span>
          </div>
          {status && (
            <span className="bg-slate-950/35 text-white border border-white/20 text-xs font-semibold px-3 py-1 rounded-lg">
              {status.configured
                ? `Resend Live • ${status.subscriberCount} Subscribers${status.domainVerified ? ` • ${status.domainName} Verified` : ' • Verify Domain for Broadcasts'}`
                : 'RESEND_API_KEY not found in Vercel'}
            </span>
          )}
        </div>
      </div>

      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/images/the_ship_inn2.webp" alt="The Ship Inn" className="h-9 w-auto" />
            <div>
              <h1 className="font-extrabold text-base text-slate-900 leading-tight">
                Email Campaign Studio
              </h1>
              <p className="text-[11px] text-slate-500">
                Sender: {status?.fromAddress || 'Loading...'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSaveDraft(false)}
              disabled={savingDraft}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              {savingDraft ? 'Saving...' : activeDraftId ? '💾 Update Draft' : '💾 Save Draft'}
            </button>
            <button
              type="button"
              onClick={() => setShowDraftsPanel((prev) => !prev)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${showDraftsPanel
                ? 'bg-blue-900 text-white border-blue-900'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-900 border-blue-300'
                }`}
            >
              📁 Saved Drafts ({savedDrafts.length})
            </button>
            <AdminHelpButton topic="campaigns" />
            <Link
              href="/admin"
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-white text-xs font-bold transition flex items-center gap-1"
            >
              <span>←</span>
              <span>Admin Home</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Split Workspace: Composer Left + Live Preview Right */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        {feedback && (
          <div
            className={`mb-5 p-4 rounded-2xl border text-sm font-semibold flex items-center justify-between gap-3 ${feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-red-50 border-red-300 text-red-900'
              }`}
          >
            <span>
              {feedback.type === 'success' ? '✅ ' : '⚠️ '}
              {feedback.text}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Collapsible Saved Campaign Drafts Manager */}
        {showDraftsPanel && (
          <div className="mb-6 bg-white rounded-3xl border-2 border-blue-200 p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">📁 Saved Campaign Drafts ({savedDrafts.length})</h2>
                <p className="text-xs text-slate-500">
                  Open any draft to continue editing, Copy a past email as a starting point, or Delete old drafts.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {activeDraftId && (
                  <button
                    type="button"
                    onClick={() => handleSaveDraft(true)}
                    className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-300 text-xs font-bold cursor-pointer"
                  >
                    + Save Current as New Copy
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDraftsPanel(false)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  ✕ Close
                </button>
              </div>
            </div>

            {savedDrafts.length === 0 ? (
              <p className="text-xs text-slate-400 italic bg-slate-50 rounded-2xl p-4 border border-slate-200">
                No saved drafts yet — design an email below and click <strong>💾 Save Draft</strong> in the top bar!
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {savedDrafts.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-2xl border-2 transition flex flex-col justify-between gap-3 ${activeDraftId === item.id
                      ? 'bg-blue-50/70 border-blue-500'
                      : 'bg-slate-50 border-slate-200'
                      }`}
                  >
                    <div>
                      <div className="font-bold text-xs text-slate-900 line-clamp-1">{item.name}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Saved: {item.updatedAt} • Template: {item.draft.templateId}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDraft(item.draft)
                          setActiveDraftId(item.id)
                          setShowDraftsPanel(false)
                          setFeedback({ type: 'success', text: `Loaded draft "${item.name}".` })
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-blue-900 text-white text-[11px] font-bold cursor-pointer"
                      >
                        ✏️ Open
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyDraft(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-bold cursor-pointer"
                      >
                        📋 Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(item.id, item.name)}
                        className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold cursor-pointer"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: 60-Second Generator Form */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-5 min-w-0">
            {/* Template Picker: Core Buttons + Seasonal & Events Dropdown */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                1. Choose Branded Template
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2.5">
                {(
                  [
                    { id: 'blank', label: '📄 Blank Clean' },
                    { id: 'shipslog', label: "📜 Ship's Log" },
                    { id: 'events', label: "📅 What's On" },
                    { id: 'general', label: '⚓ Pub News' }
                  ] as Array<{ id: CampaignTemplateId; label: string }>
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`py-2.5 px-2 rounded-xl text-xs font-bold border-2 transition cursor-pointer ${draft.templateId === tpl.id
                      ? 'bg-slate-900 text-amber-300 border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  ✨ Or Pick a Seasonal / Special Event Template:
                </label>
                <select
                  value={
                    draft.templateId === 'blank' ||
                      draft.templateId === 'shipslog' ||
                      draft.templateId === 'gallery' ||
                      draft.templateId === 'events' ||
                      draft.templateId === 'general'
                      ? ''
                      : draft.templateId
                  }
                  onChange={(e) => {
                    if (e.target.value) {
                      handleSelectTemplate(e.target.value as CampaignTemplateId)
                    }
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border-2 transition cursor-pointer focus:outline-none ${draft.templateId !== 'blank' && draft.templateId !== 'shipslog' && draft.templateId !== 'gallery' && draft.templateId !== 'events' && draft.templateId !== 'general'
                    ? 'bg-slate-900 text-amber-300 border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-slate-400'
                    }`}
                >
                  <option value="" className="bg-white text-slate-600">
                    — Select Seasonal / Special Event Template —
                  </option>
                  <option value="merrychristmas" className="bg-white text-slate-900">
                    🎬 Merry Christmas &amp; Update Your Details (Video)
                  </option>
                  <option value="christmas" className="bg-white text-slate-900">
                    🎄 Christmas &amp; Festive Dining
                  </option>
                  <option value="newyear" className="bg-white text-slate-900">
                    🥂 New Year&apos;s Eve Celebrations
                  </option>
                  <option value="valentines" className="bg-white text-slate-900">
                    ❤️ Valentine&apos;s Evening by the Sea
                  </option>
                  <option value="mothersday" className="bg-white text-slate-900">
                    💐 Mother&apos;s Day Sunday Lunch
                  </option>
                  <option value="easter" className="bg-white text-slate-900">
                    🐣 Easter Bank Holiday Weekend
                  </option>
                  <option value="fathersday" className="bg-white text-slate-900">
                    🍺 Father&apos;s Day Ales &amp; Roast
                  </option>
                  <option value="shipwreck" className="bg-white text-slate-900">
                    🎸 ShipWreck Music Festival 2027
                  </option>
                  <option value="sundayroast" className="bg-white text-slate-900">
                    🍂 Autumn &amp; Fireside Sunday Roasts
                  </option>
                </select>
              </div>

              {/* 1-Click Monthly Calendar Mailshot Loader (Single Source of Truth from /calendar) */}
              <div className="mt-3 p-3 rounded-2xl bg-amber-50/80 border border-amber-200">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] font-extrabold text-amber-950">
                    📅 Generate Mailshot from Active /calendar Data
                  </span>
                  <Link
                    href="/calendar"
                    target="_blank"
                    className="text-[11px] font-semibold text-ship-blue-700 hover:underline"
                  >
                    Preview /calendar ↗
                  </Link>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {getPublishedCalendarMonths().map((calMonth) => (
                    <button
                      key={calMonth.id}
                      type="button"
                      onClick={() => {
                        setDraft(buildEmailDraftFromCalendarMonth(calMonth))
                        setActiveDraftId(null)
                        setFeedback({
                          type: 'success',
                          text: `Loaded ${calMonth.monthLabel} ${calMonth.year} directly from /calendar data.`
                        })
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#0a192f] hover:bg-slate-800 text-amber-300 text-xs font-bold transition cursor-pointer"
                    >
                      📅 Load {calMonth.monthLabel} {calMonth.year}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Subject & Headline */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Subject Line *</label>
                <input
                  type="text"
                  value={draft.subject}
                  onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Top Eyebrow Line <span className="text-slate-400 font-normal">(small uppercase line above headline — leave blank to hide)</span>
                </label>
                <input
                  type="text"
                  value={draft.eyebrow}
                  onChange={(e) => setDraft({ ...draft, eyebrow: e.target.value })}
                  placeholder="e.g. THE SHIP INN • PORLOCK WEIR"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Main Banner Headline</label>
                <input
                  type="text"
                  value={draft.headline}
                  onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Subheadline / Dates</label>
                <input
                  type="text"
                  value={draft.subheadline}
                  onChange={(e) => setDraft({ ...draft, subheadline: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>
            </div>

            {/* Hero Image or Video Upload & Presets */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700">Email Banner Photo or Video</label>
                {draft.heroImageUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, heroImageUrl: '' })}
                    className="text-[11px] font-semibold text-slate-400 hover:text-red-600 transition cursor-pointer"
                  >
                    ✕ Remove Banner
                  </button>
                )}
              </div>

              {/* Hidden native phone/PC photo & video pickers */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadPhoto}
                className="hidden"
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/quicktime,video/webm,video/x-m4v"
                onChange={handleUploadBannerVideo}
                className="hidden"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2.5">
                <button
                  type="button"
                  disabled={uploadingImage || uploadingVideo}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border-2 border-dashed border-blue-400 bg-blue-50/70 hover:bg-blue-100/80 text-blue-900 font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
                >
                  {uploadingImage ? (
                    <>
                      <span className="inline-block w-4 h-4 border-2 border-blue-700 border-t-transparent rounded-full animate-spin" />
                      <span>Uploading Photo…</span>
                    </>
                  ) : (
                    <>
                      <span>📷</span>
                      <span>Choose Photo</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={uploadingImage || uploadingVideo}
                  onClick={() => videoInputRef.current?.click()}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border-2 border-dashed border-amber-500 bg-amber-50/80 hover:bg-amber-100/90 text-amber-950 font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
                >
                  {uploadingVideo ? (
                    <>
                      <span className="inline-block w-4 h-4 border-2 border-amber-700 border-t-transparent rounded-full animate-spin" />
                      <span>Uploading Video…</span>
                    </>
                  ) : (
                    <>
                      <span>🎬</span>
                      <span>Choose Video (MP4/MOV)</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mb-2">
                Videos automatically create a clickable Watch Video thumbnail for Outlook, Gmail and Apple Mail that opens our branded Ship Inn video player.
              </p>

              <div className="flex flex-wrap gap-1.5 mb-2">
                {HERO_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        heroImageUrl: preset.url,
                        ...(preset.linkUrl ? { heroLinkUrl: preset.linkUrl } : {}),
                        ...(preset.caption ? { heroCaption: preset.caption } : {})
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${draft.heroImageUrl === preset.url
                      ? 'bg-amber-100 border-amber-500 text-amber-950'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <input
                type="url"
                value={draft.heroImageUrl}
                onChange={(e) => setDraft({ ...draft, heroImageUrl: e.target.value })}
                placeholder="Or paste an image web link (https://...)"
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700 focus:outline-none focus:bg-white focus:border-blue-600"
              />

              {/* Editable Banner Size, Photo Caption & Click Link */}
              {draft.heroImageUrl && (
                <div className="space-y-2.5 mt-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                    <span className="text-[11px] font-bold text-slate-700">Banner Image Size:</span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'sm', label: 'Small' },
                          { id: 'md', label: 'Medium' },
                          { id: 'lg', label: 'Large' },
                          { id: 'full', label: 'Full' }
                        ] as const
                      ).map((sz) => {
                        const activeSize = draft.heroImageSize || (draft.templateId === 'shipslog' ? 'md' : 'lg')
                        return (
                          <button
                            key={sz.id}
                            type="button"
                            onClick={() => setDraft((prev) => ({ ...prev, heroImageSize: sz.id }))}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition cursor-pointer ${activeSize === sz.id
                                ? 'bg-slate-900 text-amber-300 border-slate-900'
                                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                              }`}
                          >
                            {sz.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Photo Caption <span className="text-slate-400 font-normal">(leave blank to hide)</span>
                      </label>
                      <input
                        type="text"
                        value={draft.heroCaption}
                        onChange={(e) => setDraft({ ...draft, heroCaption: e.target.value })}
                        placeholder="e.g. Tap above to explore our menus"
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:bg-white focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Photo Click Link
                      </label>
                      <input
                        type="url"
                        value={draft.heroLinkUrl}
                        onChange={(e) => setDraft({ ...draft, heroLinkUrl: e.target.value })}
                        placeholder="https://www.theshipinnporlockweir.co.uk/..."
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:bg-white focus:border-blue-600"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Extra Multi-Photo Gallery Grid (Optional — up to 6 photos with Text Next to or Under each photo) */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-extrabold text-slate-800">
                    🖼️ Extra Photo Gallery ({(draft.galleryImages || []).length}/6)
                  </label>
                  <p className="text-[10px] text-slate-500">
                    Choose text next to each photo or directly under each image (works on any template).
                  </p>
                </div>
                {(draft.galleryImages || []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, galleryImages: [] }))}
                    className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {/* Layout Switcher: Text Next to Photo | 2-Col Under | Full-Width Under */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'side_by_side', label: '▤ Text Next to Photo' },
                    { id: 'grid', label: '⊞ 2-Col (Text Under)' },
                    { id: 'stacked', label: '▬ Full-Width (Under)' }
                  ] as const
                ).map((opt) => {
                  const active = (draft.galleryLayout || 'grid') === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, galleryLayout: opt.id }))}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border transition cursor-pointer ${active
                        ? 'bg-slate-900 text-amber-300 border-slate-900'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                        }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>

              <input
                ref={galleryFileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleUploadGalleryPhotos}
                className="hidden"
              />

              <button
                type="button"
                disabled={uploadingGallery || (draft.galleryImages || []).length >= 6}
                onClick={() => galleryFileInputRef.current?.click()}
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border-2 border-dashed border-emerald-400 bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-900 font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
              >
                {uploadingGallery ? (
                  <>
                    <span className="inline-block w-3.5 h-3.5 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin" />
                    <span>Optimising &amp; Uploading Photos…</span>
                  </>
                ) : (
                  <>
                    <span>➕</span>
                    <span>Add Gallery Photos from Phone or PC (Select Multiple)</span>
                  </>
                )}
              </button>

              {(draft.galleryImages || []).length > 0 && (
                <div className="space-y-2 pt-1">
                  {(draft.galleryImages || []).map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="flex items-start gap-2.5 bg-white border border-slate-200 rounded-xl p-2"
                    >
                      <img
                        src={img.url}
                        alt={img.caption || `Gallery ${idx + 1}`}
                        className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <input
                          type="text"
                          value={img.caption || ''}
                          onChange={(e) => {
                            const val = e.target.value
                            setDraft((prev) => {
                              const next = [...(prev.galleryImages || [])]
                              next[idx] = { ...next[idx], caption: val }
                              return { ...prev, galleryImages: next }
                            })
                          }}
                          placeholder={`Photo ${idx + 1} heading / title...`}
                          className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500"
                        />
                        <textarea
                          rows={2}
                          value={img.description || ''}
                          onChange={(e) => {
                            const val = e.target.value
                            setDraft((prev) => {
                              const next = [...(prev.galleryImages || [])]
                              next[idx] = { ...next[idx], description: val }
                              return { ...prev, galleryImages: next }
                            })
                          }}
                          placeholder="Optional text next to or under this photo..."
                          className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-700 focus:outline-none focus:bg-white focus:border-blue-500 resize-none"
                        />
                        <div className="space-y-1 pt-0.5">
                          {(() => {
                            const QUICK_LINK_OPTIONS = [
                              {
                                label: 'Book a Table (/contact)',
                                value: 'https://www.theshipinnporlockweir.co.uk/contact?type=restaurant-reservation&source=email_card#contact-form'
                              },
                              {
                                label: 'Event Enquiry (/contact)',
                                value: 'https://www.theshipinnporlockweir.co.uk/contact?type=event-enquiry&source=email_card#contact-form'
                              },
                              {
                                label: '2027 Calendar (/calendar)',
                                value: 'https://www.theshipinnporlockweir.co.uk/calendar'
                              },
                              {
                                label: 'Food & Menus (/food-drink)',
                                value: 'https://www.theshipinnporlockweir.co.uk/food-drink'
                              },
                              {
                                label: 'Rooms (/rooms)',
                                value: 'https://www.theshipinnporlockweir.co.uk/rooms'
                              },
                              {
                                label: 'News & Events (/news-events)',
                                value: 'https://www.theshipinnporlockweir.co.uk/news-events'
                              },
                              {
                                label: 'Update Preferences (/preferences)',
                                value: 'https://www.theshipinnporlockweir.co.uk/preferences'
                              }
                            ]
                            const currentUrl = (img.linkUrl || '').trim()
                            const matchedOption = QUICK_LINK_OPTIONS.find((o) => o.value === currentUrl)
                            const selectValue = matchedOption ? matchedOption.value : '__custom__'
                            const shortDisplay = (() => {
                              if (!currentUrl) return 'Default campaign button'
                              try {
                                const parsed = new URL(currentUrl)
                                return `${parsed.pathname}${parsed.search ? parsed.search.slice(0, 28) + (parsed.search.length > 28 ? '…' : '') : ''}`
                              } catch {
                                return currentUrl
                              }
                            })()

                            return (
                              <>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                                    Photo Click Link
                                  </span>
                                  <span
                                    title={currentUrl}
                                    className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full truncate max-w-[210px]"
                                  >
                                    → {matchedOption ? matchedOption.label : shortDisplay}
                                  </span>
                                </div>
                                <select
                                  aria-label="Photo click destination"
                                  value={selectValue}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    if (val === '__custom__') return
                                    setDraft((prev) => {
                                      const next = [...(prev.galleryImages || [])]
                                      next[idx] = { ...next[idx], linkUrl: val }
                                      return { ...prev, galleryImages: next }
                                    })
                                  }}
                                  className="w-full px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200/70 border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-800 cursor-pointer"
                                >
                                  {QUICK_LINK_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                  <option value="__custom__">
                                    Custom URL ({shortDisplay})
                                  </option>
                                </select>
                                <input
                                  type="url"
                                  value={img.linkUrl || ''}
                                  title={img.linkUrl || ''}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    setDraft((prev) => {
                                      const next = [...(prev.galleryImages || [])]
                                      next[idx] = { ...next[idx], linkUrl: val }
                                      return { ...prev, galleryImages: next }
                                    })
                                  }}
                                  placeholder="https://www.theshipinnporlockweir.co.uk/..."
                                  className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-mono text-slate-600 focus:outline-none focus:bg-white focus:border-blue-500"
                                />
                              </>
                            )
                          })()}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px]">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => {
                                  const next = [...(prev.galleryImages || [])]
                                    ;[next[idx - 1], next[idx]] = [next[idx], next[idx - 1]]
                                  return { ...prev, galleryImages: next }
                                })
                              }
                              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                            >
                              ↑ Up
                            </button>
                          )}
                          {idx < (draft.galleryImages || []).length - 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => {
                                  const next = [...(prev.galleryImages || [])]
                                    ;[next[idx + 1], next[idx]] = [next[idx], next[idx + 1]]
                                  return { ...prev, galleryImages: next }
                                })
                              }
                              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                            >
                              ↓ Down
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                galleryImages: (prev.galleryImages || []).filter((_, i) => i !== idx)
                              }))
                            }
                            className="ml-auto px-2 py-0.5 rounded bg-red-50 hover:bg-red-100 text-red-700 font-bold cursor-pointer"
                          >
                            ✕ Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Body Copy + Rich Formatting Toolbar */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Email Message <span className="text-slate-400 font-normal">(select text &amp; click format)</span>
                </label>
              </div>

              {/* Formatting Bar: B, I, U, Subheading, Bullet + Font Size, Font Style, Align */}
              <div className="bg-slate-100 border border-slate-300 rounded-xl p-2 flex flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-1 pr-2 border-r border-slate-300">
                  <button
                    type="button"
                    onClick={() => applyTextFormat('bold')}
                    title="Bold (**text**)"
                    className="px-2 py-1 rounded-lg bg-white hover:bg-slate-900 hover:text-white border border-slate-300 text-xs font-black text-slate-900 cursor-pointer transition"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTextFormat('italic')}
                    title="Italic (*text*)"
                    className="px-2 py-1 rounded-lg bg-white hover:bg-slate-900 hover:text-white border border-slate-300 text-xs italic font-serif font-bold text-slate-900 cursor-pointer transition"
                  >
                    I
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTextFormat('underline')}
                    title="Underline (__text__)"
                    className="px-2 py-1 rounded-lg bg-white hover:bg-slate-900 hover:text-white border border-slate-300 text-xs underline font-bold text-slate-900 cursor-pointer transition"
                  >
                    U
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTextFormat('heading')}
                    title="Insert Section Subheading (## Heading)"
                    className="px-2 py-1 rounded-lg bg-white hover:bg-slate-900 hover:text-white border border-slate-300 text-[11px] font-extrabold text-slate-800 cursor-pointer transition"
                  >
                    H2
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTextFormat('bullet')}
                    title="Insert Bullet Point (- item)"
                    className="px-2 py-1 rounded-lg bg-white hover:bg-slate-900 hover:text-white border border-slate-300 text-[11px] font-bold text-slate-800 cursor-pointer transition"
                  >
                    • List
                  </button>
                </div>

                {/* Font Size */}
                <div className="flex items-center gap-1 pr-2 border-r border-slate-300">
                  <span className="text-[10px] font-bold text-slate-500">Size:</span>
                  {(
                    [
                      { id: 'sm', label: 'S' },
                      { id: 'md', label: 'M' },
                      { id: 'lg', label: 'L' },
                      { id: 'xl', label: 'XL' }
                    ] as const
                  ).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, bodyFontSize: sz.id }))}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border cursor-pointer transition ${(draft.bodyFontSize || 'md') === sz.id
                          ? 'bg-slate-900 text-amber-300 border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-200'
                        }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>

                {/* Font Style */}
                <select
                  value={draft.bodyFontFamily || 'auto'}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      bodyFontFamily: e.target.value as CampaignDraft['bodyFontFamily']
                    }))
                  }
                  title="Email Body Font Style"
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-800 cursor-pointer"
                >
                  <option value="auto">Font: Template Default</option>
                  <option value="sans">Font: Clean Modern (Arial)</option>
                  <option value="serif">Font: Classic Book (Georgia)</option>
                  <option value="nautical">Font: Old Ship&apos;s Log (Italic Serif)</option>
                </select>

                {/* Alignment */}
                <div className="flex items-center gap-1 ml-auto">
                  {(
                    [
                      { id: 'left', label: '⬅ Left' },
                      { id: 'center', label: '⬌ Center' }
                    ] as const
                  ).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, bodyAlign: al.id }))}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer transition ${(draft.bodyAlign || 'left') === al.id
                          ? 'bg-slate-900 text-amber-300 border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-200'
                        }`}
                    >
                      {al.label}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                ref={bodyTextareaRef}
                rows={6}
                value={draft.bodyParagraphs}
                onChange={(e) => setDraft({ ...draft, bodyParagraphs: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600 leading-relaxed"
              />
            </div>

            {/* CTA Buttons */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Main Button Text</label>
                  <input
                    type="text"
                    value={draft.primaryCtaText}
                    onChange={(e) => setDraft({ ...draft, primaryCtaText: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Main Button Link</label>
                  <input
                    type="url"
                    value={draft.primaryCtaUrl}
                    onChange={(e) => setDraft({ ...draft, primaryCtaUrl: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Second Button Text <span className="text-slate-400 font-normal">(blank = hide)</span>
                  </label>
                  <input
                    type="text"
                    value={draft.secondaryCtaText || ''}
                    onChange={(e) => setDraft({ ...draft, secondaryCtaText: e.target.value })}
                    placeholder="Optional second button..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Second Button Link</label>
                  <input
                    type="url"
                    value={draft.secondaryCtaUrl || ''}
                    onChange={(e) => setDraft({ ...draft, secondaryCtaUrl: e.target.value })}
                    placeholder="https://www.theshipinnporlockweir.co.uk/..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* Optional Capped Promo Campaign Voucher Attachment (Greyed out until Proposal 06 Gift Vouchers is commissioned) */}
            <div
              className="bg-slate-100 border-2 border-slate-200 rounded-2xl p-3.5 space-y-1.5 opacity-65 select-none"
              title="Available with the Online Gift Vouchers & Bar QR module"
            >
              <label className="flex items-center justify-between gap-2 cursor-not-allowed">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled
                    checked={false}
                    onChange={() => { }}
                    className="w-4 h-4 accent-slate-400 cursor-not-allowed"
                  />
                  <span className="text-xs font-extrabold text-slate-500">
                    🎟️ Attach Capped Promo Voucher (Scannable QR at Bar)
                  </span>
                </div>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-600 shrink-0">
                  🔒 Optional Add-On
                </span>
              </label>
              <p className="text-[11px] text-slate-500 pl-6">
                Available with the Online Gift Vouchers &amp; Bar QR Scanner module.
              </p>

              {draft.promoVoucher?.enabled && Boolean(0) && (
                <div className="space-y-2.5 pt-2 border-t border-amber-200">
                  {/* Mode Switcher: Strictly 1-Use Per Subscriber vs Shared Capped QR */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          promoVoucher: { ...draft.promoVoucher!, mode: 'single_use' }
                        })
                      }
                      className={`py-2 px-2.5 rounded-xl border text-[11px] font-extrabold transition cursor-pointer ${draft.promoVoucher.mode === 'single_use'
                        ? 'bg-slate-900 text-amber-300 border-slate-900'
                        : 'bg-white text-slate-700 border-amber-300'
                        }`}
                    >
                      🔒 1-Use Per Subscriber (Claim Link)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          promoVoucher: { ...draft.promoVoucher!, mode: 'shared' }
                        })
                      }
                      className={`py-2 px-2.5 rounded-xl border text-[11px] font-extrabold transition cursor-pointer ${draft.promoVoucher.mode !== 'single_use'
                        ? 'bg-slate-900 text-amber-300 border-slate-900'
                        : 'bg-white text-slate-700 border-amber-300'
                        }`}
                    >
                      🔁 Shared Capped QR (Option A)
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Campaign Name</label>
                      <input
                        type="text"
                        value={draft.promoVoucher.campaignName}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            promoVoucher: { ...draft.promoVoucher!, campaignName: e.target.value }
                          })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-semibold text-slate-900"
                      />
                    </div>
                    {draft.promoVoucher.mode !== 'single_use' ? (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Shared Promo Code</label>
                        <input
                          type="text"
                          value={draft.promoVoucher.code}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              promoVoucher: { ...draft.promoVoucher!, code: e.target.value.toUpperCase() }
                            })
                          }
                          className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-mono font-bold text-slate-900 uppercase"
                        />
                      </div>
                    ) : (
                      <div className="flex items-end">
                        <div className="w-full px-3 py-1.5 bg-emerald-50 border border-emerald-300 rounded-xl text-[11px] font-bold text-emerald-900">
                          ✅ Auto-generates 1 unique QR per subscriber email
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Value (£)</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        step={1}
                        value={draft.promoVoucher.amount}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            promoVoucher: { ...draft.promoVoucher!, amount: Number(e.target.value) || 5 }
                          })
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Max Scans Cap</label>
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        value={draft.promoVoucher.maxRedemptions}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            promoVoucher: { ...draft.promoVoucher!, maxRedemptions: Number(e.target.value) || 50 }
                          })
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Expiry Date</label>
                      <input
                        type="date"
                        value={draft.promoVoucher.expiresDateIso}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            promoVoucher: { ...draft.promoVoucher!, expiresDateIso: e.target.value }
                          })
                        }
                        className="w-full px-2 py-1.5 bg-white border border-amber-300 rounded-xl text-[11px] font-bold text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Voucher Condition / Message
                    </label>
                    <input
                      type="text"
                      value={draft.promoVoucher.conditionText || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          promoVoucher: { ...draft.promoVoucher!, conditionText: e.target.value }
                        })
                      }
                      placeholder="e.g. Valid on any Food or Drink spend over £20"
                      className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-xl text-xs text-slate-900"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Send Test Email Box */}
            <form
              onSubmit={handleSendTest}
              className="pt-4 border-t border-slate-200 space-y-3"
            >
              <label className="block text-xs font-extrabold uppercase tracking-wider text-blue-900">
                2. Send Instant Test Email
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />
                <button
                  type="submit"
                  disabled={sendingTest || !status?.configured}
                  className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs sm:text-sm transition cursor-pointer disabled:opacity-50 shrink-0 shadow-xs"
                >
                  {sendingTest ? 'Sending...' : 'Send Test'}
                </button>
              </div>
              {status && !status.domainVerified && (
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Note: Until <strong>theshipinnporlockweir.co.uk</strong> is verified under Resend → Domains, Resend allows test emails to your own Resend account email address.
                </p>
              )}
            </form>

            {/* Broadcast to Audience (Protected + Optional Delayed Schedule) */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              {status && status.subscriberCount === 0 && (status.globalContactCount || 0) > 0 && (
                <button
                  type="button"
                  disabled={syncingContacts}
                  onClick={handleSyncContacts}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl text-xs sm:text-sm transition cursor-pointer disabled:opacity-50"
                >
                  {syncingContacts
                    ? `Syncing ${status.globalContactCount} Contacts... (takes ~12s)`
                    : `🔄 Link All ${status.globalContactCount} Resend Contacts to The Ship Inn`}
                </button>
              )}

              {/* Target Audience Filter: All Subscribers vs Locals Only */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Target Audience
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAudienceTarget('all')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${audienceTarget === 'all'
                        ? 'bg-slate-900 text-amber-300 border-slate-900 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                      }`}
                  >
                    🌍 All Subscribers ({status?.subscriberCount || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudienceTarget('locals')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${audienceTarget === 'locals'
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400'
                      }`}
                  >
                    🏡 Locals Only ({status?.localsCount || 0})
                  </button>
                </div>
                {audienceTarget === 'locals' && (
                  <p className="text-[11px] text-emerald-800 leading-snug">
                    Ideal for short-notice midweek Food &amp; Drink specials or quiet-night offers for Exmoor &amp; West Somerset neighbours.
                  </p>
                )}
              </div>

              {/* Optional Delayed / Scheduled Send */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={useSchedule}
                    onChange={(e) => setUseSchedule(e.target.checked)}
                    className="accent-blue-700 w-4 h-4"
                  />
                  <span>⏰ Schedule for a specific date &amp; time</span>
                </label>
                {useSchedule && (
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                )}
              </div>

              {/* Mandatory 2-Step Pre-Send Safety Check */}
              {(() => {
                const isTested = lastTestedDraftSig === JSON.stringify(draft)
                return (
                  <div
                    className={`rounded-2xl p-3 border text-xs space-y-2 ${isTested
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : 'bg-amber-50 border-amber-300 text-amber-950'
                      }`}
                  >
                    <div className="font-extrabold flex items-center gap-1.5">
                      <span>{isTested ? '✅' : '🔒'}</span>
                      <span>
                        {isTested
                          ? 'Step 1 Complete: Test Email sent for this version.'
                          : 'Step 1 Required: Send a Test Email to yourself above before broadcasting.'}
                      </span>
                    </div>
                    {isTested && (
                      <label className="flex items-start gap-2 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={testApprovedByStaff}
                          onChange={(e) => setTestApprovedByStaff(e.target.checked)}
                          className="mt-0.5 accent-emerald-700 w-4 h-4 shrink-0"
                        />
                        <span className="font-semibold leading-snug">
                          Step 2: I have checked the Test Email in my inbox and confirm it looks great and is ready to send to all subscribers.
                        </span>
                      </label>
                    )}
                  </div>
                )
              })()}

              <button
                type="button"
                disabled={
                  sendingBroadcast ||
                  !status?.broadcastsEnabled ||
                  !status?.domainVerified ||
                  !status?.hasAudience ||
                  (audienceTarget === 'locals'
                    ? (status?.localsCount || 0) === 0
                    : (status?.subscriberCount || 0) === 0) ||
                  lastTestedDraftSig !== JSON.stringify(draft) ||
                  !testApprovedByStaff
                }
                onClick={handleSendBroadcast}
                className="w-full py-3 px-4 bg-slate-900 hover:bg-blue-900 text-white font-bold rounded-2xl text-xs sm:text-sm transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {!status?.broadcastsEnabled
                  ? `🔒 Live Broadcasts Paused (${status?.subscriberCount || 0} Subscribers Ready)`
                  : sendingBroadcast
                    ? 'Queueing Broadcast...'
                    : !status?.domainVerified
                      ? '🔒 Verify Domain in Resend to Unlock Full Broadcasts'
                      : audienceTarget === 'locals' && (status?.localsCount || 0) === 0
                        ? '🏡 No Locals Signed Up Yet (Toggle "I’m a Local" on Signup)'
                        : lastTestedDraftSig !== JSON.stringify(draft)
                          ? '🔒 Send a Test Email First to Unlock Broadcast'
                          : !testApprovedByStaff
                            ? '🔒 Tick Confirmation Box Above to Unlock Broadcast'
                            : useSchedule
                              ? audienceTarget === 'locals'
                                ? `⏰ Schedule Broadcast to ${status.localsCount} Locals`
                                : `⏰ Schedule Broadcast to ${status.subscriberCount} Subscribers`
                              : audienceTarget === 'locals'
                                ? `🏡 Send Broadcast to ${status.localsCount} Locals Only`
                                : `📣 Send Broadcast to All ${status.subscriberCount} Subscribers`}
              </button>
            </div>
          </div>

          {/* RIGHT: Live Email Preview */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs min-w-0 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-200">
              <div className="min-w-0 flex-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block">
                  Live Inbox Preview
                </span>
                <span className="text-xs text-slate-700 font-semibold block break-words sm:truncate">
                  Subject: {draft.subject}
                </span>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setPreviewMode('desktop')}
                  className={`px-3 py-1 rounded-lg font-bold cursor-pointer transition whitespace-nowrap ${previewMode === 'desktop' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                    }`}
                >
                  💻 Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('mobile')}
                  className={`px-3 py-1 rounded-lg font-bold cursor-pointer transition whitespace-nowrap ${previewMode === 'mobile' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                    }`}
                >
                  📱 Mobile
                </button>
              </div>
            </div>

            <div className="bg-slate-200/70 rounded-2xl p-2 sm:p-3 flex justify-center overflow-hidden">
              <iframe
                title="Live Email Preview"
                srcDoc={previewHtml}
                className="bg-white rounded-xl shadow-md border border-slate-300 transition-all duration-300 max-w-full"
                style={{
                  width: previewMode === 'mobile' ? '375px' : '100%',
                  maxWidth: '100%',
                  height: '780px'
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
