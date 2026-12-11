'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import AdminHelpButton from '@/components/AdminHelpButton'
import SmartImage from '@/components/SmartImage'
import { compressImage } from '@/lib/imageCompressor'
import { upload } from '@vercel/blob/client'
import SocialVideoEmbed from '@/components/SocialVideoEmbed'
import PhotoGalleryGrid from '@/components/PhotoGalleryGrid'
import AnimatedPhotoReel from '@/components/studio/AnimatedPhotoReel'
import type { SlideTransitionType } from '@/lib/photoReelExporter'
import { normalizeSocialUrl, NormalizedSocial } from '@/lib/socialUrlHelper'

interface MusicTrackItem {
  id: string
  title: string
  artist: string
  mood: string
  duration: number
  audioUrl: string
  source: 'incompetech' | 'jamendo' | 'starter'
  license?: string
}

interface PublishedItem {
  id: string
  type: 'event' | 'news'
  title: string
  eventDate?: string
  eventTime?: string
  location?: string
  excerpt: string
  coverImage?: string
  coverImages?: string[]
  videoUrl?: string
  videoFileName?: string
  platform?: 'facebook' | 'instagram'
  embedUrl?: string
  isSilent?: boolean
  musicUrl?: string
  musicTitle?: string
  musicArtist?: string
  musicVolume?: number
  muteOriginalVideo?: boolean
  overlayText?: string
  overlayPosition?: 'top' | 'center' | 'bottom'
  overlayStyle?: 'brand' | 'bold' | 'clean' | 'orange'
  bookingRequired?: boolean
  pdfUrl?: string
  pdfFileName?: string
  ctaText?: string
  ctaLink?: string
  publishedAt: string
  createdAt?: string
}

function formatRelativeTime(dateString?: string): string {
  if (!dateString) return 'Recently'
  try {
    const now = Date.now()
    const then = new Date(dateString).getTime()
    if (isNaN(then)) return dateString // If it's already 'Just Now' or formatted
    const diffSec = Math.floor((now - then) / 1000)
    if (diffSec < 60) return 'Just now'
    const diffMin = Math.floor(diffSec / 60)
    if (diffMin < 60) return `${diffMin}m ago`
    const diffHours = Math.floor(diffMin / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    const diffDays = Math.floor(diffHours / 24)
    if (diffDays < 7) return `${diffDays}d ago`
    return new Date(dateString).toLocaleDateString('en-GB')
  } catch {
    return dateString || 'Recently'
  }
}

export default function StaffPwaClient() {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(false)

  // PWA Install Prompt
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)

  // Facebook Composer State
  const [postHeadline, setPostHeadline] = useState('')
  const [caption, setCaption] = useState('')
  const [extendedSummary, setExtendedSummary] = useState('')
  const [mediaTab, setMediaTab] = useState<'social' | 'photo' | 'video'>('social')

  // Media Inputs
  const [socialLink, setSocialLink] = useState('')
  const [normalizedSocial, setNormalizedSocial] = useState<NormalizedSocial | null>(null)
  const [socialParseError, setSocialParseError] = useState<string | null>(null)

  const [photoItems, setPhotoItems] = useState<{ id: string; file: File; dataUrl: string }[]>([])
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false)

  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [videoFileUrl, setVideoFileUrl] = useState<string | null>(null)
  const [videoFileSize, setVideoFileSize] = useState<string | null>(null)
  const [videoThumbnailPreview, setVideoThumbnailPreview] = useState<string | null>(null)

  // Secondary Options Drawer
  const [showMoreOptions, setShowMoreOptions] = useState(false)
  const [showSocialInput, setShowSocialInput] = useState(false)
  const [showSummaryInput, setShowSummaryInput] = useState(false)
  const [showPdfDrawer, setShowPdfDrawer] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [isLockHovered, setIsLockHovered] = useState(false)
  const [postType, setPostType] = useState<'event' | 'news'>('news')
  const unifiedFileInputRef = useRef<HTMLInputElement | null>(null)
  const photoOnlyInputRef = useRef<HTMLInputElement | null>(null)
  const videoOnlyInputRef = useRef<HTMLInputElement | null>(null)
  const musicFileInputRef = useRef<HTMLInputElement | null>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)

  // Royalty-Free Music State
  const [showMusicDrawer, setShowMusicDrawer] = useState(false)
  const [musicSearchQuery, setMusicSearchQuery] = useState('')
  const [musicMood, setMusicMood] = useState<'all' | 'upbeat' | 'corporate' | 'chill' | 'energetic' | 'cinematic'>('all')
  const [musicTracks, setMusicTracks] = useState<MusicTrackItem[]>([])
  const [isLoadingMusic, setIsLoadingMusic] = useState(false)
  const [jamendoEnabled, setJamendoEnabled] = useState(false)
  const [previewingTrackId, setPreviewingTrackId] = useState<string | null>(null)
  const [isUploadingMusic, setIsUploadingMusic] = useState(false)

  const [musicUrl, setMusicUrl] = useState('')
  const [musicTitle, setMusicTitle] = useState('')
  const [musicArtist, setMusicArtist] = useState('')
  const [musicVolume, setMusicVolume] = useState(0.7)
  const [muteOriginalVideo, setMuteOriginalVideo] = useState(true)

  // Video Title / Text Overlay State
  const [showOverlayDrawer, setShowOverlayDrawer] = useState(false)
  const [overlayText, setOverlayText] = useState('')
  const [slideTransition, setSlideTransition] = useState<SlideTransitionType>('kenburns')
  const [slideDurationSec, setSlideDurationSec] = useState<number>(3)
  const [overlayPosition, setOverlayPosition] = useState<'top' | 'center' | 'bottom'>('bottom')
  const [overlayStyle, setOverlayStyle] = useState<'brand' | 'bold' | 'clean' | 'orange'>('brand')
  const [eventDate, setEventDate] = useState(() => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    return tomorrow.toISOString().split('T')[0]
  })
  const [eventTime, setEventTime] = useState('7:30 PM')
  const [location, setLocation] = useState('The Ship Inn, Porlock Weir')
  const [bookingRequired, setBookingRequired] = useState(false)
  const [isSilentMode, setIsSilentMode] = useState(true)

  // Optional PDF Attachment
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfFileName, setPdfFileName] = useState<string | null>(null)
  const [isUploadingPdf, setIsUploadingPdf] = useState(false)

  // CTA Link State
  const [ctaPreset, setCtaPreset] = useState<string>('none')
  const [ctaCustomText, setCtaCustomText] = useState('')
  const [ctaCustomLink, setCtaCustomLink] = useState('')

  // Submission & Feed State
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploadStatusText, setUploadStatusText] = useState('')
  const [postSuccessMessage, setPostSuccessMessage] = useState(false)
  const [publishedItems, setPublishedItems] = useState<PublishedItem[]>([])
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null)

  // Two-Tap Safe Delete State
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null)
  const deleteTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Initialize Auth & Load Feed
  useEffect(() => {
    fetch('/api/staff-auth')
      .then((res) => res.json())
      .then((data) => {
        if (data?.authenticated) {
          setIsAuthenticated(true)
        }
      })
      .catch(() => { })

    const handleBeforeInstall = (e: any) => {
      e.preventDefault()
      setDeferredPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstall)

    fetch(`/api/demo-posh?t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.items)) {
          setPublishedItems(data.items)
        }
      })
      .catch(() => { })

    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
  }, [])

  // Fetch Royalty-Free Music tracks from /api/studio-music
  const fetchMusicTracks = async (moodVal = musicMood, queryVal = musicSearchQuery) => {
    setIsLoadingMusic(true)
    try {
      const params = new URLSearchParams()
      if (moodVal && moodVal !== 'all') params.set('mood', moodVal)
      if (queryVal.trim()) params.set('q', queryVal.trim())
      const res = await fetch(`/api/studio-music?${params.toString()}`)
      const data = await res.json()
      if (data?.success && Array.isArray(data.tracks)) {
        setMusicTracks(data.tracks)
        setJamendoEnabled(Boolean(data.jamendoEnabled))
      }
    } catch (err) {
      console.error('Error fetching studio music:', err)
    } finally {
      setIsLoadingMusic(false)
    }
  }

  useEffect(() => {
    if (showMusicDrawer) {
      fetchMusicTracks(musicMood, musicSearchQuery)
    } else if (previewAudioRef.current) {
      previewAudioRef.current.pause()
      setPreviewingTrackId(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMusicDrawer, musicMood])

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause()
        previewAudioRef.current = null
      }
    }
  }, [])

  const stopMusicPreview = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause()
    }
    setPreviewingTrackId(null)
  }

  const toggleTrackPreview = (track: MusicTrackItem) => {
    if (previewingTrackId === track.id) {
      stopMusicPreview()
      return
    }
    if (!previewAudioRef.current) {
      previewAudioRef.current = new Audio()
      previewAudioRef.current.onended = () => setPreviewingTrackId(null)
    }
    previewAudioRef.current.pause()
    previewAudioRef.current.src = track.audioUrl
    previewAudioRef.current.volume = musicVolume
    previewAudioRef.current.play().catch(() => { })
    setPreviewingTrackId(track.id)
  }

  const handleCustomMusicUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setIsUploadingMusic(true)
    try {
      const safeName = `music-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
      const blob = await upload(safeName, file, {
        access: 'public',
        handleUploadUrl: '/api/upload-video',
      })
      stopMusicPreview()
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ')
      setMusicUrl(blob.url)
      setMusicTitle(cleanTitle || 'Custom Track')
      setMusicArtist('Uploaded MP3')
    } catch (err: any) {
      alert('Audio upload failed: ' + (err?.message || 'Please try a smaller MP3/M4A file.'))
    } finally {
      setIsUploadingMusic(false)
    }
  }

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/staff-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.trim() })
      })
      if (res.ok) {
        setIsAuthenticated(true)
        setPinError(false)
        setPinInput('')
      } else {
        setPinError(true)
        setPinInput('')
      }
    } catch {
      setPinError(true)
      setPinInput('')
    }
  }

  // 1-Tap Paste from Clipboard
  const handlePasteFromClipboard = async () => {
    try {
      if (navigator?.clipboard?.readText) {
        const text = await navigator.clipboard.readText()
        if (text) {
          handleSocialUrlChange(text.trim())
        }
      } else {
        alert('Clipboard access not permitted. Please paste the URL into the box manually.')
      }
    } catch {
      alert('Could not read clipboard. Please paste the URL into the box manually.')
    }
  }

  // Social URL Change & Real-Time Normalization
  const handleSocialUrlChange = (val: string) => {
    setSocialLink(val)
    const trimmed = val.trim()
    if (!trimmed) {
      setNormalizedSocial(null)
      setSocialParseError(null)
      return
    }

    try {
      const norm = normalizeSocialUrl(trimmed)
      setNormalizedSocial(norm)
      setSocialParseError(null)
    } catch (err: any) {
      setNormalizedSocial(null)
      setSocialParseError(err.message || 'Please enter a valid Facebook or Instagram Reel URL.')
    }
  }

  // Unified Multi-File Handler (Multiple Photos OR Single Video via click or drag-and-drop)
  const processUnifiedFiles = async (filesInput: FileList | File[]) => {
    const files = Array.from(filesInput || [])
    if (files.length === 0) return

    setShowSocialInput(false)
    setSocialLink('')
    setNormalizedSocial(null)
    setSocialParseError(null)

    const imageFiles = files.filter((f) => f.type.startsWith('image/'))
    const videoCandidate = files.find((f) => f.type.startsWith('video/'))

    if (imageFiles.length > 0) {
      setMediaTab('photo')
      setVideoFile(null)
      setVideoFileUrl(null)
      setVideoThumbnailPreview(null)
      setVideoFileSize(null)
      setIsCompressingPhoto(true)
      try {
        const remainingSlots = Math.max(0, 10 - photoItems.length)
        const batch = imageFiles.slice(0, remainingSlots)
        if (batch.length === 0) {
          alert('You can attach up to 10 photos per post.')
          return
        }
        const processed: { id: string; file: File; dataUrl: string }[] = []
        for (const file of batch) {
          let dataUrl = ''
          try {
            const res = await compressImage(file, { maxWidthOrHeight: 1200, quality: 0.8 })
            dataUrl = res.dataUrl
          } catch {
            dataUrl = URL.createObjectURL(file)
          }
          processed.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            file,
            dataUrl,
          })
        }
        setPhotoItems((prev) => [...prev, ...processed].slice(0, 10))
      } finally {
        setIsCompressingPhoto(false)
      }
      return
    }

    if (videoCandidate) {
      setMediaTab('video')
      setPhotoItems([])
      const sizeMB = (videoCandidate.size / (1024 * 1024)).toFixed(1)
      setVideoFile(videoCandidate)
      setVideoFileSize(`${sizeMB} MB`)
      const blobUrl = URL.createObjectURL(videoCandidate)
      setVideoFileUrl(blobUrl)

      const video = document.createElement('video')
      video.src = blobUrl
      video.muted = true
      video.playsInline = true
      video.currentTime = 1.0
      video.onloadeddata = () => {
        video.currentTime = Math.min(1.0, video.duration / 2)
      }
      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas')
          canvas.width = video.videoWidth || 640
          canvas.height = video.videoHeight || 360
          const ctx = canvas.getContext('2d')
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
            setVideoThumbnailPreview(canvas.toDataURL('image/jpeg', 0.85))
          }
        } catch { }
      }
    }
  }

  // Photo Selection with WebP compression (supports multiple photos)
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return
    await processUnifiedFiles(e.target.files)
  }

  // Video Selection & Canvas Frame Extraction
  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const sizeMB = (file.size / (1024 * 1024)).toFixed(1)
    setVideoFile(file)
    setVideoFileSize(`${sizeMB} MB`)

    const blobUrl = URL.createObjectURL(file)
    setVideoFileUrl(blobUrl)

    // Extract frame for preview thumbnail
    const video = document.createElement('video')
    video.src = blobUrl
    video.muted = true
    video.playsInline = true
    video.currentTime = 1.0

    video.onloadeddata = () => {
      video.currentTime = Math.min(1.0, video.duration / 2)
    }

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = video.videoWidth || 640
        canvas.height = video.videoHeight || 360
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          const thumbUrl = canvas.toDataURL('image/jpeg', 0.85)
          setVideoThumbnailPreview(thumbUrl)
        }
      } catch (err) {
        console.warn('Frame capture fallback:', err)
      }
    }
  }

  // PDF File Selection
  const handlePdfSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setPdfFile(file)
      setPdfFileName(file.name)
    }
  }

  // Resolve CTA Button
  const resolveCta = () => {
    if (ctaPreset === 'book') return { text: 'Reserve Table', link: '/contact' }
    if (ctaPreset === 'rooms') return { text: 'View Rooms & Stay', link: '/rooms' }
    if (ctaPreset === 'xmas') return { text: 'Festive & Christmas', link: '/christmas' }
    if (ctaPreset === 'menu') return { text: 'Explore Food & Drink', link: '/eat-drink' }
    if (ctaPreset === 'gallery') return { text: 'View Photo Gallery', link: '/gallery' }
    if (ctaPreset === 'custom' && ctaCustomText.trim()) return { text: ctaCustomText.trim(), link: ctaCustomLink.trim() || '#' }
    return { text: undefined, link: undefined }
  }

  // Can Submit Check
  const isPostReady = Boolean(
    (mediaTab === 'social' && normalizedSocial) ||
    (mediaTab === 'photo' && photoItems.length > 0) ||
    (mediaTab === 'video' && videoFile)
  )

  // Submit Post
  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isPostReady) {
      alert('Please add a valid Reel link, Photo(s), or Video clip.')
      return
    }

    setIsSubmitting(true)
    setUploadStatusText('Preparing update...')

    try {
      let finalMediaUrl = ''
      let finalCoverImage = photoItems[0]?.dataUrl || videoThumbnailPreview || '/images/Ship -new-thatch.webp'
      let finalCoverImages: string[] | undefined = undefined
      let finalPdfUrl: string | undefined = undefined

      // 1. Direct Video or Multi-Photo Upload via Vercel Blob
      if (mediaTab === 'video' && videoFile) {
        setUploadStatusText('Uploading video to Edge CDN...')
        const newBlob = await upload(videoFile.name, videoFile, {
          access: 'public',
          handleUploadUrl: '/api/upload-video',
        })
        finalMediaUrl = newBlob.url
      } else if (mediaTab === 'photo' && photoItems.length > 0) {
        const uploadedUrls: string[] = []
        for (let i = 0; i < photoItems.length; i++) {
          const item = photoItems[i]
          setUploadStatusText(
            photoItems.length > 1
              ? `Uploading photo ${i + 1} of ${photoItems.length}...`
              : 'Uploading flyer image...'
          )
          try {
            const uniqueFilename = `flyer-${Date.now()}-${i}-${item.file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
            const newBlob = await upload(uniqueFilename, item.file, {
              access: 'public',
              handleUploadUrl: '/api/upload-video',
            })
            uploadedUrls.push(newBlob?.url || item.dataUrl)
          } catch {
            uploadedUrls.push(item.dataUrl)
          }
        }
        finalCoverImages = uploadedUrls.filter(Boolean)
        finalCoverImage = finalCoverImages[0] || '/images/Ship -new-thatch.webp'
      } else if (mediaTab === 'social' && normalizedSocial) {
        finalMediaUrl = normalizedSocial.url
      }

      // 2. Upload PDF if attached (via Vercel Blob client upload handler)
      if (pdfFile) {
        setUploadStatusText('Uploading menu PDF...')
        setIsUploadingPdf(true)
        try {
          const uniquePdfName = `menu-${Date.now()}-${pdfFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
          const newPdfBlob = await upload(uniquePdfName, pdfFile, {
            access: 'public',
            handleUploadUrl: '/api/upload-video',
          })
          finalPdfUrl = newPdfBlob.url
        } catch (pdfErr: any) {
          console.error('PDF upload failed:', pdfErr)
          alert('Warning: Menu PDF could not be uploaded (' + (pdfErr?.message || 'upload error') + ').')
        } finally {
          setIsUploadingPdf(false)
        }
      }

      setUploadStatusText('Publishing post to website...')
      const cta = resolveCta()

      const rawHeadline = postHeadline.trim()
      const rawCaption = caption.trim()
      let titleText =
        rawHeadline ||
        (postType === 'event' ? 'Upcoming Event at The Ship Inn' : 'Update from The Ship Inn')
      let remainderText = rawHeadline ? rawCaption : ''

      if (!rawHeadline && rawCaption) {
        const lines = rawCaption.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
        if (lines.length > 1 && lines[0].length <= 95) {
          titleText = lines[0]
          remainderText = lines.slice(1).join('\n')
        } else {
          const sentenceMatch = rawCaption.match(/^(.+?[.!?])(?:\s+([\s\S]+))?$/)
          if (sentenceMatch && sentenceMatch[1].length <= 95) {
            titleText = sentenceMatch[1].trim()
            remainderText = (sentenceMatch[2] || '').trim()
          } else if (rawCaption.length > 85) {
            const cutAt = rawCaption.lastIndexOf(' ', 85)
            const splitPos = cutAt > 30 ? cutAt : 85
            titleText = `${rawCaption.slice(0, splitPos).trim()}…`
            remainderText = rawCaption
          } else {
            titleText = rawCaption
            remainderText = ''
          }
        }
      }

      const excerptText =
        [remainderText, extendedSummary.trim()].filter(Boolean).join('\n\n') ||
        (remainderText ? '' : rawCaption) ||
        (postType === 'event'
          ? 'Upcoming event at The Ship Inn Porlock Weir.'
          : 'Latest news and updates from The Ship Inn Porlock Weir.')

      const newItem: PublishedItem = {
        id: `post-${Date.now()}`,
        type: postType,
        title: titleText,
        eventDate: postType === 'event' ? eventDate : undefined,
        eventTime: postType === 'event' ? eventTime : undefined,
        location: postType === 'event' ? location : undefined,
        excerpt: excerptText,
        coverImage: finalCoverImage,
        coverImages: finalCoverImages,
        videoUrl: finalMediaUrl || undefined,
        videoFileName: mediaTab === 'video' && videoFile ? videoFile.name : undefined,
        platform: normalizedSocial?.platform,
        embedUrl: normalizedSocial?.embedUrl,
        isSilent: mediaTab === 'video' ? isSilentMode : false,
        musicUrl: mediaTab === 'video' && musicUrl ? musicUrl : undefined,
        musicTitle: mediaTab === 'video' && musicUrl ? musicTitle : undefined,
        musicArtist: mediaTab === 'video' && musicUrl ? musicArtist : undefined,
        musicVolume: mediaTab === 'video' && musicUrl ? musicVolume : undefined,
        muteOriginalVideo: mediaTab === 'video' && musicUrl ? muteOriginalVideo : undefined,
        overlayText: overlayText.trim() || undefined,
        overlayPosition: overlayText.trim() ? overlayPosition : undefined,
        overlayStyle: overlayText.trim() ? overlayStyle : undefined,
        bookingRequired: postType === 'event' ? bookingRequired : false,
        pdfUrl: finalPdfUrl,
        pdfFileName: pdfFile ? pdfFile.name : undefined,
        ctaText: cta.text,
        ctaLink: cta.link,
        publishedAt: 'Just Now',
        createdAt: new Date().toISOString(),
      }

      const res = await fetch('/api/demo-posh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: newItem }),
      })

      const data = await res.json()
      if (!data.success) {
        throw new Error(data.error || 'Server failed to save post')
      }

      if (Array.isArray(data.items)) {
        setPublishedItems(data.items)
      } else {
        setPublishedItems([newItem, ...publishedItems])
      }

      setPostSuccessMessage(true)

      // Reset Composer Form
      stopMusicPreview()
      setPostHeadline('')
      setCaption('')
      setExtendedSummary('')
      setSocialLink('')
      setNormalizedSocial(null)
      setPhotoItems([])
      setVideoFile(null)
      setVideoFileUrl(null)
      setVideoThumbnailPreview(null)
      setMusicUrl('')
      setMusicTitle('')
      setMusicArtist('')
      setMusicVolume(0.7)
      setMuteOriginalVideo(true)
      setShowMusicDrawer(false)
      setOverlayText('')
      setOverlayPosition('bottom')
      setOverlayStyle('brand')
      setShowOverlayDrawer(false)
      setPdfFile(null)
      setPdfFileName(null)
      setCtaPreset('none')
      setCtaCustomText('')
      setCtaCustomLink('')
      setTimeout(() => setPostSuccessMessage(false), 5000)
    } catch (err: any) {
      alert('Error publishing post: ' + err.message)
    } finally {
      setIsSubmitting(false)
      setUploadStatusText('')
    }
  }

  // Safe Two-Tap Delete Handler
  const handleDeleteClick = (id: string) => {
    if (confirmDeleteId === id) {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current)
      setConfirmDeleteId(null)
      executeDelete(id)
    } else {
      setConfirmDeleteId(id)
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current)
      deleteTimerRef.current = setTimeout(() => {
        setConfirmDeleteId(null)
      }, 4000)
    }
  }

  const executeDelete = async (id: string) => {
    setIsDeletingId(id)
    try {
      const res = await fetch('/api/demo-posh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id }),
      })
      const data = await res.json()
      if (!data.success) {
        throw new Error(data.error || 'Failed to delete')
      }
      if (Array.isArray(data.items)) {
        setPublishedItems(data.items)
      } else {
        setPublishedItems((prev) => prev.filter((i) => i.id !== id))
      }
    } catch (err: any) {
      alert('Delete failed: ' + err.message)
    } finally {
      setIsDeletingId(null)
    }
  }

  // One-Tap Social Syndication Helper
  const copyFormattedSocialPost = (item: PublishedItem) => {
    const shareUrl = `https://www.theshipinnporlockweir.co.uk/post/${item.id}`

    // Silently pre-warm the 1200x630 Facebook OG card on Vercel's Edge CDN so Facebook never hits a cold start
    const isVideoReel = Boolean(item.videoUrl)
    const isMultiPhoto = !isVideoReel && Array.isArray(item.coverImages) && item.coverImages.length > 1
    const ov = item.overlayText ? `&ov=${encodeURIComponent(item.overlayStyle || 'brand')}` : ''
    const warmImgUrl = isVideoReel
      ? `/api/demo-posh/image?id=${encodeURIComponent(item.id)}&v=play2${ov}`
      : isMultiPhoto
        ? `/api/demo-posh/image?id=${encodeURIComponent(item.id)}&v=collage${item.coverImages!.length}`
        : `/api/demo-posh/image?id=${encodeURIComponent(item.id)}&v=card`
    fetch(warmImgUrl).catch(() => {})
    fetch(`/post/${encodeURIComponent(item.id)}`).catch(() => {})

    const actionLabel = item.videoUrl ? 'Watch on our Website' : 'View Full Details & Menu on our Website'
    const bodyLine = item.excerpt && item.excerpt !== item.title ? `\n\n${item.excerpt}` : ''
    const text = `⚓ ${item.title}${bodyLine}

👉 ${actionLabel}: ${shareUrl}

📞 Book a Table: 01643 863288
#TheShipInn #PorlockWeir #Exmoor #SomersetPub`

    navigator.clipboard.writeText(text)
    setCopyFeedback(item.id)
    setTimeout(() => setCopyFeedback(null), 3000)
  }

  // 1. PIN LOCK SCREEN (with clear Red Closed Padlock)
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-100 text-slate-800 flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="max-w-sm w-full bg-white border border-slate-200 rounded-3xl p-7 shadow-lg text-center">
          <div className="mb-4 flex justify-center">
            <SmartImage
              src="/images/the_ship_inn2.webp"
              alt="The Ship Inn Logo"
              className="h-20 w-auto"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold uppercase tracking-wider mb-3">
            <svg className="w-3.5 h-3.5 text-red-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Locked • Staff Access</span>
          </div>

          <h1 className="text-2xl font-serif font-bold text-blue-950 tracking-wide">The Ship Inn</h1>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            Enter your 4-digit staff passcode to post photos, videos, or events.
          </p>

          <form onSubmit={handlePinSubmit} className="mt-6 space-y-4">
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••"
              className="w-full text-center tracking-[0.5em] text-2xl py-3.5 bg-slate-50 border-2 border-slate-200 rounded-2xl text-slate-900 placeholder-slate-300 focus:outline-none focus:bg-white focus:border-blue-600 font-mono transition"
            />

            {pinError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2 font-medium">
                Incorrect PIN. (Tip: Demo default is <span className="font-mono font-bold">1572</span> or <span className="font-mono font-bold">7924</span>)
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[46px] py-3.5 bg-[#1877F2] hover:bg-blue-700 text-white font-bold text-sm rounded-xl shadow-md transition transform active:scale-95 cursor-pointer"
            >
              Unlock Staff Publisher
            </button>
          </form>
        </div>

        <div className="text-center text-[11px] text-slate-400 mt-6">
          The Ship Inn, Porlock Weir • Internal Staff Tool
        </div>
      </div>
    )
  }

  // 2. MAIN COMPOSER & TIMELINE VIEW (Facebook-Style Clean Light-Mode UI)
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-20 font-sans overflow-x-hidden py-5 px-3 sm:px-6">
      <div className="max-w-xl mx-auto space-y-6">
        {/* Clean Minimal Header (No Live Site clutter, Large Green Open / Red Closed Padlock) */}
        <header className="bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SmartImage
              src="/images/the_ship_inn2.webp"
              alt="The Ship Inn Logo"
              className="h-9 w-auto shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
                Create Post
              </h1>
              <p className="text-[11px] text-slate-500 truncate">The Ship Inn, Porlock Weir</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <AdminHelpButton topic="staff" />
            <Link
              href="/admin"
              className="min-h-[44px] px-3 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-blue-900 rounded-xl transition flex items-center gap-1"
            >
              <span>←</span>
              <span className="hidden sm:inline">Admin Home</span>
              <span className="sm:hidden">Home</span>
            </Link>
            <Link
              href="/news-events"
              target="_blank"
              className="min-h-[44px] px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 rounded-xl border border-slate-200 hover:border-blue-200 transition flex items-center gap-1.5"
            >
              <span className="hidden sm:inline">Live Feed</span>
              <span className="sm:hidden">Feed</span>
            </Link>

            <a
              href="https://www.itsmyapp.co.uk/video-editor"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-orange-50 hover:text-orange-700 rounded-xl border border-slate-200 hover:border-orange-200 transition flex items-center gap-1.5"
              title="Trim, crop & edit videos locally in your browser"
            >
              <span>🎬</span>
              <span className="hidden sm:inline">Video Editor</span>
            </a>

            {/* Large Visual Padlock Button: Green Open when unlocked, Red Closed on hover/lock */}
            <button
              type="button"
              onMouseEnter={() => setIsLockHovered(true)}
              onMouseLeave={() => setIsLockHovered(false)}
              onClick={async () => {
                await fetch('/api/staff-auth', { method: 'DELETE' }).catch(() => { })
                setIsAuthenticated(false)
              }}
              title="Unlocked — Click to lock Staff Publisher"
              aria-label="Lock Staff Publisher"
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border-2 font-bold text-xs transition-all flex items-center gap-2 cursor-pointer shadow-xs ${isLockHovered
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
        </header>

        {/* Main Composer Card */}
        <main className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
            <div className="p-4 sm:p-6 space-y-4">
              {/* Top Post Type Selector (Pub News vs Calendar Event) */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-0.5">
                  Post Type:
                </span>
                <button
                  type="button"
                  onClick={() => setPostType('news')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition cursor-pointer ${postType === 'news'
                      ? 'bg-blue-50 border-blue-400 text-blue-800 shadow-2xs'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                >
                  <span>📰 Pub News</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPostType('event')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition cursor-pointer ${postType === 'event'
                      ? 'bg-blue-50 border-blue-400 text-blue-800 shadow-2xs'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                >
                  <span>📅 Calendar Event</span>
                </button>
              </div>

              {/* Event Details Drawer (shown cleanly when Calendar Event is selected) */}
              {postType === 'event' && (
                <div className="p-3.5 bg-blue-50/50 border border-blue-200/80 rounded-2xl space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Event Date</label>
                      <input
                        type="date"
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Event Time</label>
                      <input
                        type="text"
                        value={eventTime}
                        onChange={(e) => setEventTime(e.target.value)}
                        placeholder="e.g. 7:30 PM"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Location"
                      className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                    />
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={bookingRequired}
                        onChange={(e) => setBookingRequired(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                      />
                      <span>Booking Required</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Facebook-Style Headline + Main Status / Caption Box */}
              <div className="rounded-2xl border border-slate-200 bg-white focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 transition overflow-hidden">
                <input
                  type="text"
                  value={postHeadline}
                  onChange={(e) => setPostHeadline(e.target.value)}
                  placeholder="Post Headline (e.g. Traditional Sunday Roast — optional)"
                  className="w-full bg-slate-50/70 px-4 py-2.5 text-sm font-bold text-slate-900 placeholder:text-slate-400 border-b border-slate-200/80 focus:outline-none focus:bg-white"
                />
                <textarea
                  rows={3}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="What's on at The Ship Inn today?"
                  className="w-full bg-transparent px-4 pt-3 pb-2 text-base sm:text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none leading-relaxed"
                />
                {showSummaryInput && (
                  <div className="px-4 pb-3 pt-1 border-t border-slate-100">
                    <textarea
                      rows={2}
                      value={extendedSummary}
                      onChange={(e) => setExtendedSummary(e.target.value)}
                      placeholder="Add extra description or menu notes..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none resize-none"
                    />
                  </div>
                )}
              </div>

              {/* Hidden File Inputs */}
              <input
                ref={unifiedFileInputRef}
                type="file"
                multiple
                accept="image/*,video/mp4,video/quicktime,video/webm"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    processUnifiedFiles(e.target.files)
                  }
                  e.target.value = ''
                }}
                className="hidden"
              />
              <input
                ref={photoOnlyInputRef}
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    processUnifiedFiles(e.target.files)
                  }
                  e.target.value = ''
                }}
                className="hidden"
              />
              <input
                ref={videoOnlyInputRef}
                type="file"
                accept="video/mp4,video/quicktime,video/webm"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    processUnifiedFiles(e.target.files)
                  }
                  e.target.value = ''
                }}
                className="hidden"
              />

              {/* Unified Drag-and-Drop Media Zone (Facebook "Add photos or videos / or drag and drop") */}
              {photoItems.length === 0 && !videoFileUrl && !showSocialInput && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => unifiedFileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') unifiedFileInputRef.current?.click()
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setIsDragging(false)
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      processUnifiedFiles(e.dataTransfer.files)
                    }
                  }}
                  className={`flex flex-col items-center justify-center min-h-[148px] rounded-2xl border-2 border-dashed transition-all cursor-pointer p-6 text-center ${isDragging
                      ? 'border-blue-600 bg-blue-50/70 scale-[1.01]'
                      : 'border-slate-300 bg-slate-50/60 hover:bg-slate-50 hover:border-blue-400'
                    }`}
                >
                  <div className="w-11 h-11 rounded-full bg-white border border-slate-200 shadow-xs flex items-center justify-center text-slate-700 mb-2.5">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                      <circle cx="9" cy="9" r="2" />
                      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                    </svg>
                  </div>
                  <span className="text-sm font-bold text-slate-900">Add photos or videos</span>
                  <span className="text-xs text-slate-500 mt-0.5">Select multiple photos or drag and drop</span>
                </div>
              )}

              {isCompressingPhoto && (
                <p className="text-xs text-blue-600 font-semibold animate-pulse text-center py-2">
                  Optimising photos to lightweight WebP...
                </p>
              )}

              {/* Facebook-Style Multi-Photo Preview Grid */}
              {photoItems.length > 0 && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setIsDragging(false)
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      processUnifiedFiles(e.dataTransfer.files)
                    }
                  }}
                  className={`relative rounded-2xl overflow-hidden border bg-slate-50 p-3 space-y-2.5 transition ${isDragging ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200'
                    }`}
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-bold text-slate-700">
                      {photoItems.length === 1 ? '1 Photo Ready' : `${photoItems.length} Photos Ready`}{' '}
                      <span className="text-[10px] font-medium text-slate-400">(max 10)</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {photoItems.length < 10 && (
                        <button
                          type="button"
                          onClick={() => photoOnlyInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold cursor-pointer transition"
                        >
                          + Add More
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPhotoItems([])}
                        aria-label="Remove all photos"
                        className="px-2 py-1 rounded-lg bg-white hover:bg-red-50 text-slate-500 hover:text-red-600 border border-slate-200 text-[11px] font-bold cursor-pointer transition"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {photoItems.length === 1 ? (
                    <div className="relative flex justify-center">
                      <img
                        src={photoItems[0].dataUrl}
                        alt="Attached preview"
                        className="max-h-[340px] w-auto rounded-xl object-contain shadow-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setPhotoItems([])}
                        aria-label="Remove photo"
                        className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/95 hover:bg-red-50 text-slate-700 hover:text-red-600 border border-slate-200 shadow-sm flex items-center justify-center font-bold cursor-pointer transition"
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`grid gap-2 ${photoItems.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'
                        }`}
                    >
                      {photoItems.map((item, idx) => (
                        <div
                          key={item.id}
                          className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-white"
                        >
                          <img
                            src={item.dataUrl}
                            alt={`Photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-bold">
                            {idx === 0 ? 'Cover' : idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPhotoItems((prev) => prev.filter((p) => p.id !== item.id))
                            }
                            aria-label={`Remove photo ${idx + 1}`}
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/95 hover:bg-red-50 text-slate-700 hover:text-red-600 border border-slate-200 shadow-xs flex items-center justify-center text-xs font-bold cursor-pointer transition"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      {photoItems.length < 10 && (
                        <button
                          type="button"
                          onClick={() => photoOnlyInputRef.current?.click()}
                          className="aspect-square rounded-xl border-2 border-dashed border-slate-300 hover:border-blue-500 bg-white hover:bg-blue-50/40 flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-blue-600 transition cursor-pointer"
                        >
                          <span className="text-lg font-bold">+</span>
                          <span className="text-[11px] font-bold">Add Photo</span>
                        </button>
                      )}
                    </div>
                  )}

                  {photoItems.length >= 2 && (
                    <div className="mt-3 pt-3 border-t border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-800">
                          ✨ Photo Reel Motion &amp; Video Export
                        </span>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={slideTransition}
                            onChange={(e) => setSlideTransition(e.target.value as SlideTransitionType)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                          >
                            <option value="kenburns">Ken Burns (Zoom &amp; Pan)</option>
                            <option value="fade">Smooth Crossfade</option>
                            <option value="slide">Slide Left</option>
                            <option value="zoom">Zoom In</option>
                            <option value="grid">Static Photo Grid</option>
                          </select>
                          {slideTransition !== 'grid' && (
                            <select
                              value={slideDurationSec}
                              onChange={(e) => setSlideDurationSec(Number(e.target.value))}
                              className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                            >
                              <option value={2}>2s / photo</option>
                              <option value={3}>3s / photo</option>
                              <option value={4}>4s / photo</option>
                              <option value={5}>5s / photo</option>
                            </select>
                          )}
                        </div>
                      </div>

                      {slideTransition !== 'grid' && (
                        <AnimatedPhotoReel
                          images={photoItems.map((p) => p.dataUrl)}
                          alt={postHeadline || 'Ship Inn Photo Reel'}
                          transition={slideTransition}
                          secondsPerPhoto={slideDurationSec}
                          heightClass="h-64 sm:h-72 rounded-xl"
                          overlayText={overlayText}
                          overlayPosition={overlayPosition}
                          musicUrl={musicUrl}
                          musicTitle={musicTitle}
                          musicVolume={musicVolume}
                          showExportButton={true}
                          exportFilename={postHeadline || 'ship-inn-reel'}
                        />
                      )}
                    </div>
                  )}
                </div>
              )}

              {videoFileUrl && (
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 p-3 space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-bold text-slate-700">
                      Video Ready {videoFileSize ? `(${videoFileSize})` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        stopMusicPreview()
                        setVideoFile(null)
                        setVideoFileUrl(null)
                        setVideoThumbnailPreview(null)
                        setVideoFileSize(null)
                        setShowMusicDrawer(false)
                        setShowOverlayDrawer(false)
                      }}
                      aria-label="Remove video"
                      className="w-7 h-7 rounded-full bg-white hover:bg-red-50 text-slate-600 hover:text-red-600 border border-slate-200 flex items-center justify-center font-bold cursor-pointer transition"
                    >
                      ×
                    </button>
                  </div>
                  <div className="max-w-[260px] mx-auto">
                    <SocialVideoEmbed
                      url={videoFileUrl}
                      posterUrl={videoThumbnailPreview || undefined}
                      musicUrl={musicUrl || undefined}
                      musicTitle={musicTitle || undefined}
                      musicArtist={musicArtist || undefined}
                      musicVolume={musicVolume}
                      muteOriginalVideo={muteOriginalVideo}
                      overlayText={overlayText || undefined}
                      overlayPosition={overlayPosition}
                      overlayStyle={overlayStyle}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMusicDrawer((prev) => !prev)
                        setShowOverlayDrawer(false)
                      }}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${musicUrl || showMusicDrawer
                          ? 'bg-violet-50 border-violet-300 text-violet-700'
                          : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                        }`}
                    >
                      <span>🎵</span>
                      <span className="truncate">{musicUrl ? musicTitle || 'Music Added' : 'Add Music'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowOverlayDrawer((prev) => !prev)
                        setShowMusicDrawer(false)
                      }}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${overlayText.trim() || showOverlayDrawer
                          ? 'bg-sky-50 border-sky-300 text-sky-700'
                          : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                        }`}
                    >
                      <span>Aa</span>
                      <span className="truncate">{overlayText.trim() ? 'Title Added' : 'Add Title / Text'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Attached Music Summary Bar */}
              {musicUrl && (
                <div className="bg-violet-50/70 border border-violet-200 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center shrink-0 text-sm">
                        🎵
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{musicTitle}</p>
                        <p className="text-[10px] text-slate-500 truncate">{musicArtist || 'Royalty-Free Track'}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        stopMusicPreview()
                        setMusicUrl('')
                        setMusicTitle('')
                        setMusicArtist('')
                      }}
                      className="text-[11px] font-bold text-red-600 hover:bg-red-50 px-2 py-1 rounded-lg transition cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-violet-200/70">
                    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 flex-1">
                      <span>Vol</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={musicVolume}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value)
                          setMusicVolume(v)
                          if (previewAudioRef.current) previewAudioRef.current.volume = v
                        }}
                        className="w-full accent-violet-600 cursor-pointer"
                      />
                      <span className="text-[10px] text-slate-500 w-7 text-right">{Math.round(musicVolume * 100)}%</span>
                    </label>

                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={muteOriginalVideo}
                        onChange={(e) => setMuteOriginalVideo(e.target.checked)}
                        className="accent-violet-600 rounded cursor-pointer"
                      />
                      <span>Mute video mic</span>
                    </label>
                  </div>
                </div>
              )}

              {showSocialInput && (
                <div className="space-y-3 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      Paste Facebook or Instagram Reel Link
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSocialInput(false)
                        setSocialLink('')
                        setNormalizedSocial(null)
                        setSocialParseError(null)
                      }}
                      className="text-slate-400 hover:text-slate-700 px-1.5 font-bold cursor-pointer"
                      aria-label="Close social link input"
                    >
                      ×
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={socialLink}
                      onChange={(e) => {
                        setMediaTab('social')
                        handleSocialUrlChange(e.target.value)
                      }}
                      placeholder="https://www.facebook.com/reel/..."
                      className="flex-1 min-h-[42px] bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setMediaTab('social')
                        handlePasteFromClipboard()
                      }}
                      className="min-h-[42px] px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold rounded-xl transition shrink-0 cursor-pointer"
                    >
                      Paste
                    </button>
                  </div>

                  {socialParseError && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 font-medium">
                      {socialParseError}
                    </p>
                  )}

                  {normalizedSocial && (
                    <div className="pt-1 max-w-[260px] mx-auto">
                      <SocialVideoEmbed url={normalizedSocial.url} />
                    </div>
                  )}
                </div>
              )}

              {/* Facebook-Style 5-Tile Quick Attachment & Options Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <button
                  type="button"
                  onClick={() => photoOnlyInputRef.current?.click()}
                  className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${mediaTab === 'photo' && photoItems.length > 0
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                >
                  <svg className="w-4.5 h-4.5 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                    <circle cx="9" cy="9" r="2" />
                    <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                  </svg>
                  <span>{photoItems.length > 0 ? `Photos (${photoItems.length})` : 'Photos / Flyer'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => videoOnlyInputRef.current?.click()}
                  className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${mediaTab === 'video' && videoFileUrl
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                >
                  <svg className="w-4.5 h-4.5 text-blue-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="m10 8 6 4-6 4V8Z" />
                  </svg>
                  <span>Video / Reel</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowSocialInput(true)
                    setMediaTab('social')
                    setPhotoItems([])
                    setVideoFile(null)
                    setVideoFileUrl(null)
                  }}
                  className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${showSocialInput
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                >
                  <svg className="w-4.5 h-4.5 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                  <span>Social Link</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPdfDrawer(!showPdfDrawer)}
                  className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${pdfFileName || showPdfDrawer
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                >
                  <svg className="w-4.5 h-4.5 text-rose-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6" />
                    <path d="M16 13H8" />
                    <path d="M16 17H8" />
                  </svg>
                  <span>{pdfFileName ? 'PDF Attached ✓' : 'Menu PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSummaryInput(!showSummaryInput)}
                  className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${showSummaryInput || extendedSummary
                      ? 'bg-orange-50 border-orange-300 text-orange-700'
                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                >
                  <svg className="w-4.5 h-4.5 text-orange-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" x2="8" y1="13" y2="13" />
                    <line x1="16" x2="8" y1="17" y2="17" />
                  </svg>
                  <span>Extra Details</span>
                </button>
              </div>

              {/* Optional Menu PDF Drawer (opens right beneath the Menu PDF button) */}
              {showPdfDrawer && (
                <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold text-slate-800">📄 Attach Menu or Wine List PDF</label>
                    {pdfFileName && (
                      <button
                        type="button"
                        onClick={() => {
                          setPdfFile(null)
                          setPdfFileName(null)
                        }}
                        className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        ✕ Remove PDF
                      </button>
                    )}
                  </div>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handlePdfSelect}
                    className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-white file:text-emerald-800 file:border file:border-emerald-300 hover:file:bg-emerald-50 file:cursor-pointer"
                  />
                  {pdfFileName && <p className="text-[11px] text-emerald-800 font-semibold">✓ Attached: {pdfFileName}</p>}
                </div>
              )}

              {/* Facebook-Style Post Settings Rows */}
              <div className="pt-2 border-t border-slate-100 space-y-1">
                <p className="text-xs font-bold text-slate-900 px-1 pb-1">Post settings</p>

                {/* Add Music / Audio Row + Inline Drawer */}
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMusicDrawer((prev) => !prev)
                      setShowOverlayDrawer(false)
                    }}
                    className="w-full flex items-center justify-between gap-3 px-2 py-2.5 rounded-xl hover:bg-violet-50/70 transition cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-violet-100 flex items-center justify-center text-violet-700 shrink-0 text-sm">
                        🎵
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">Add music / audio</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {musicTitle ? `Selected: ${musicTitle}` : 'Pick royalty-free music or upload MP3'}
                        </p>
                      </div>
                    </div>
                    <span className="text-slate-400 text-xs">{showMusicDrawer ? '▾' : '▸'}</span>
                  </button>

                  {showMusicDrawer && (
                    <div className="mt-1 mb-2 mx-1 bg-slate-50 border border-violet-200 rounded-2xl p-3.5 space-y-3 shadow-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">Royalty-Free Music Library</p>
                          <p className="text-[10px] text-slate-500">
                            {jamendoEnabled
                              ? '1,400+ Instrumental Tracks • Tap play to preview'
                              : 'Instant starter pack • Or upload your own MP3'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            stopMusicPreview()
                            setShowMusicDrawer(false)
                          }}
                          className="p-1 text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                          aria-label="Close music library"
                        >
                          ×
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={musicSearchQuery}
                          onChange={(e) => setMusicSearchQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              fetchMusicTracks(musicMood, musicSearchQuery)
                            }
                          }}
                          placeholder="Search mood or track..."
                          className="flex-1 min-h-[36px] bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 focus:border-violet-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => fetchMusicTracks(musicMood, musicSearchQuery)}
                          className="min-h-[36px] px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold rounded-xl transition cursor-pointer shrink-0"
                        >
                          Go
                        </button>
                        <input
                          ref={musicFileInputRef}
                          type="file"
                          accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,audio/aac"
                          onChange={handleCustomMusicUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={isUploadingMusic}
                          onClick={() => musicFileInputRef.current?.click()}
                          title="Upload your own MP3/M4A file"
                          className="min-h-[36px] px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl transition cursor-pointer shrink-0"
                        >
                          {isUploadingMusic ? '...' : 'MP3'}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                        {(['all', 'upbeat', 'corporate', 'chill', 'energetic', 'cinematic'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setMusicMood(m)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold capitalize transition shrink-0 cursor-pointer ${musicMood === m
                                ? 'bg-violet-600 text-white'
                                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>

                      <div className="max-h-[210px] overflow-y-auto divide-y divide-slate-100 border border-slate-200 bg-white rounded-xl">
                        {isLoadingMusic ? (
                          <p className="text-xs text-slate-500 text-center py-5 animate-pulse">Loading royalty-free tracks...</p>
                        ) : musicTracks.length === 0 ? (
                          <p className="text-xs text-slate-500 text-center py-5">No matching tracks found.</p>
                        ) : (
                          musicTracks.map((track) => {
                            const isSelected = musicUrl === track.audioUrl
                            const isPreviewing = previewingTrackId === track.id
                            return (
                              <div
                                key={track.id}
                                className={`flex items-center justify-between gap-2 px-2.5 py-2 transition ${isSelected ? 'bg-violet-50/80' : 'hover:bg-slate-50'
                                  }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleTrackPreview(track)}
                                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold transition cursor-pointer ${isPreviewing
                                      ? 'bg-violet-600 text-white'
                                      : 'bg-slate-100 hover:bg-violet-100 text-slate-700 hover:text-violet-700'
                                    }`}
                                >
                                  {isPreviewing ? '❚❚' : '▶'}
                                </button>

                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold text-slate-900 truncate">{track.title}</p>
                                  <p className="text-[10px] text-slate-500 truncate">
                                    {track.artist} • <span className="capitalize">{track.mood}</span>
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => {
                                    stopMusicPreview()
                                    setMusicUrl(track.audioUrl)
                                    setMusicTitle(track.title)
                                    setMusicArtist(track.artist)
                                    setShowMusicDrawer(false)
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0 ${isSelected
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-900 hover:bg-violet-600 text-white'
                                    }`}
                                >
                                  {isSelected ? 'Selected ✓' : 'Use'}
                                </button>
                              </div>
                            )
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Video Title / Text Overlay Row + Inline Drawer */}
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOverlayDrawer((prev) => !prev)
                      setShowMusicDrawer(false)
                    }}
                    className="w-full flex items-center justify-between gap-3 px-2 py-2.5 rounded-xl hover:bg-sky-50/70 transition cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-sky-100 flex items-center justify-center text-sky-700 shrink-0 text-xs font-extrabold">
                        Aa
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">Video title / text overlay</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {overlayText.trim()
                            ? `"${overlayText.trim()}"`
                            : 'Shows over video & on Facebook share card'}
                        </p>
                      </div>
                    </div>
                    <span className="text-slate-400 text-xs">{showOverlayDrawer ? '▾' : '▸'}</span>
                  </button>

                  {showOverlayDrawer && (
                    <div className="mt-1 mb-2 mx-1 bg-slate-50 border border-sky-200 rounded-2xl p-3.5 space-y-3 shadow-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">Video Title / Text Overlay</p>
                          <p className="text-[10px] text-slate-500">
                            Shows over your video AND is baked into the Facebook share card!
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowOverlayDrawer(false)}
                          className="p-1 text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                          aria-label="Close text overlay editor"
                        >
                          ×
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={85}
                          value={overlayText}
                          onChange={(e) => setOverlayText(e.target.value)}
                          placeholder="e.g. Cosy Fireside Pints at Porlock Weir"
                          className="flex-1 min-h-[38px] bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
                        />
                        {overlayText && (
                          <button
                            type="button"
                            onClick={() => setOverlayText('')}
                            className="text-[11px] font-bold text-red-600 hover:bg-red-50 px-2 py-1.5 rounded-lg cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-600">Position</span>
                        <div className="inline-flex bg-white p-0.5 rounded-xl border border-slate-200">
                          {(['top', 'center', 'bottom'] as const).map((pos) => (
                            <button
                              key={pos}
                              type="button"
                              onClick={() => setOverlayPosition(pos)}
                              className={`px-3 py-1 rounded-lg text-[11px] font-bold capitalize transition cursor-pointer ${overlayPosition === pos
                                  ? 'bg-sky-600 text-white shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                              {pos}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold text-slate-600 block">Style</span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {(
                            [
                              { id: 'brand', label: 'Navy + Gold', cls: 'bg-[#0A192F] text-amber-300 border-amber-400/40' },
                              { id: 'bold', label: 'Bold Dark', cls: 'bg-black text-white border-slate-700' },
                              { id: 'clean', label: 'Clean White', cls: 'bg-white text-slate-900 border-slate-300' },
                              { id: 'orange', label: 'Orange Pop', cls: 'bg-gradient-to-r from-[#FF6B00] to-[#FF9F1C] text-white border-orange-400' },
                            ] as const
                          ).map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setOverlayStyle(st.id)}
                              className={`px-2 py-1.5 rounded-xl border text-[11px] font-extrabold transition cursor-pointer ${st.cls} ${overlayStyle === st.id ? 'ring-2 ring-blue-500 ring-offset-1' : 'opacity-80 hover:opacity-100'
                                }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Silent Ambient Mode Toggle Switch */}
                <div className="flex items-center justify-between gap-3 px-2 py-2.5 rounded-xl hover:bg-slate-50 transition">
                  <div>
                    <p className="text-xs font-bold text-slate-900">Start videos muted</p>
                    <p className="text-[11px] text-slate-500">Clean playback without sudden sound</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isSilentMode}
                    onClick={() => setIsSilentMode(!isSilentMode)}
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${isSilentMode ? 'bg-[#1877F2]' : 'bg-slate-300'
                      }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${isSilentMode ? 'translate-x-5' : 'translate-x-0'
                        }`}
                    />
                  </button>
                </div>

                {/* Call-to-Action Button Expandable Row */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowMoreOptions(!showMoreOptions)}
                    className="w-full flex items-center justify-between gap-3 px-2 py-2.5 rounded-xl hover:bg-slate-50 transition cursor-pointer text-left"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">Call-to-action button</p>
                      <p className="text-[11px] text-slate-500">
                        {ctaPreset === 'none'
                          ? 'No button'
                          : ctaPreset === 'book'
                            ? 'Reserve Table (/contact)'
                            : ctaPreset === 'rooms'
                              ? 'View Rooms & Stay (/rooms)'
                              : ctaPreset === 'xmas'
                                ? 'Festive & Christmas Menu'
                                : ctaPreset === 'menu'
                                  ? 'Explore Food & Drink'
                                  : ctaPreset === 'gallery'
                                    ? 'View Photo Gallery'
                                    : ctaCustomText || 'Custom button link'}
                      </p>
                    </div>
                    <span className="text-slate-400 text-xs">{showMoreOptions ? '▾' : '▸'}</span>
                  </button>

                  {showMoreOptions && (
                    <div className="mt-1 mb-2 mx-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <select
                        value={ctaPreset}
                        onChange={(e) => setCtaPreset(e.target.value)}
                        className="w-full min-h-[40px] bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      >
                        <option value="none">No button</option>
                        <option value="book">Reserve Table (/contact)</option>
                        <option value="rooms">View Rooms &amp; Stay (/rooms)</option>
                        <option value="xmas">Festive &amp; Christmas Menu (/christmas)</option>
                        <option value="menu">Explore Food &amp; Drink (/eat-drink)</option>
                        <option value="gallery">View Photo Gallery (/gallery)</option>
                        <option value="custom">Custom Button Label &amp; URL</option>
                      </select>

                      {ctaPreset === 'custom' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Button Text"
                            value={ctaCustomText}
                            onChange={(e) => setCtaCustomText(e.target.value)}
                            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                          />
                          <input
                            type="url"
                            placeholder="Button Link (/page or https://)"
                            value={ctaCustomLink}
                            onChange={(e) => setCtaCustomLink(e.target.value)}
                            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Anchored Bottom Facebook-Style Action Footer */}
            <div className="px-4 sm:px-6 py-3.5 bg-slate-50/80 border-t border-slate-200 space-y-3">
              <button
                type="button"
                onClick={handlePostSubmit}
                disabled={!isPostReady || isSubmitting}
                className={`w-full min-h-[46px] py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${isPostReady && !isSubmitting
                    ? 'bg-[#1877F2] hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 cursor-pointer'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
              >
                <span>{isSubmitting ? uploadStatusText || 'Publishing...' : 'Post'}</span>
              </button>

              {postSuccessMessage && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                    <span>✓</span>
                    <span>Posted! Your update is live on the pub website.</span>
                  </div>
                  {publishedItems[0] && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => copyFormattedSocialPost(publishedItems[0])}
                        className="min-h-[38px] px-3 py-1.5 bg-[#1877F2] hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Copy Facebook Post</span>
                      </button>
                      <a
                        href="https://www.facebook.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition flex items-center gap-1"
                      >
                        <span>Open FB ↗</span>
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ============================================================== */}
          {/* TIMELINE FEED MANAGEMENT BELOW COMPOSER                       */}
          {/* ============================================================== */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span>⚓</span>
                <span>Timeline Feed ({publishedItems.length})</span>
              </h3>
              <span className="text-[11px] text-slate-500">Live on The Ship Inn</span>
            </div>

            {publishedItems.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center text-slate-500 text-xs">
                <span className="text-3xl mb-2 block">⚓</span>
                <p className="font-semibold text-slate-700">No posts published yet.</p>
                <p className="text-[11px] mt-0.5">Use the composer card above to post your first video, reel or flyer!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {publishedItems.map((item) => {
                  const isInstagramReel =
                    item.platform === 'instagram' ||
                    (item.videoUrl && item.videoUrl.includes('instagram.com'))
                  const isFacebookReel =
                    item.platform === 'facebook' ||
                    (item.videoUrl && (item.videoUrl.includes('facebook.com') || item.videoUrl.includes('fb.watch')))

                  const badgeLabel = isInstagramReel
                    ? 'Instagram Reel'
                    : isFacebookReel
                      ? 'Facebook Reel'
                      : item.videoUrl
                        ? 'Video'
                        : item.type === 'event'
                          ? 'Calendar Event'
                          : 'Flyer'

                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-3xl p-4 shadow-xs space-y-3"
                    >
                      {/* Post Meta Header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeLabel === 'Instagram Reel'
                                ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                                : badgeLabel === 'Facebook Reel'
                                  ? 'bg-[#1877F2] text-white'
                                  : badgeLabel === 'Calendar Event'
                                    ? 'bg-amber-600 text-white'
                                    : badgeLabel === 'Flyer'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-blue-600 text-white'
                              }`}
                          >
                            {badgeLabel}
                          </span>

                          {item.eventDate && (
                            <span className="text-[10px] font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                              📅 {item.eventDate} {item.eventTime ? `@ ${item.eventTime}` : ''}
                            </span>
                          )}

                          <span className="text-[10px] text-slate-400">
                            {formatRelativeTime(item.createdAt || item.publishedAt)}
                          </span>
                        </div>

                        {/* Two-Tap Safe Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(item.id)}
                          disabled={isDeletingId === item.id}
                          className={`min-h-[36px] px-3 py-1 text-xs font-bold rounded-xl transition cursor-pointer ${confirmDeleteId === item.id
                              ? 'bg-red-600 text-white animate-pulse'
                              : 'bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 border border-slate-200'
                            }`}
                        >
                          {isDeletingId === item.id
                            ? 'Deleting...'
                            : confirmDeleteId === item.id
                              ? 'Tap again to confirm'
                              : 'Delete'}
                        </button>
                      </div>

                      {/* Post Title & Excerpt */}
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 leading-snug">{item.title}</h4>
                        {item.excerpt && item.excerpt !== item.title && (
                          <p className="text-xs text-slate-600 mt-1 whitespace-pre-line leading-relaxed">{item.excerpt}</p>
                        )}
                      </div>

                      {/* Visual Media Preview */}
                      {item.videoUrl ? (
                        <div className="max-w-[280px]">
                          <SocialVideoEmbed
                            url={item.videoUrl}
                            title={item.title}
                            posterUrl={item.coverImage}
                            musicUrl={item.musicUrl}
                            musicTitle={item.musicTitle}
                            musicArtist={item.musicArtist}
                            musicVolume={item.musicVolume}
                            muteOriginalVideo={item.muteOriginalVideo}
                            overlayText={item.overlayText}
                            overlayPosition={item.overlayPosition}
                            overlayStyle={item.overlayStyle}
                          />
                        </div>
                      ) : (item.coverImages?.length || item.coverImage) ? (
                        <div className="rounded-2xl overflow-hidden border border-slate-200 max-w-[320px]">
                          <PhotoGalleryGrid
                            images={
                              item.coverImages && item.coverImages.length > 0
                                ? item.coverImages
                                : item.coverImage
                                  ? [item.coverImage]
                                  : []
                            }
                            alt={item.title}
                            heightClass="h-56"
                          />
                        </div>
                      ) : null}

                      {/* Action Bar (Syndication & Share) */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                        {item.pdfUrl && (
                          <a
                            href={item.pdfUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[38px] px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-xs font-bold text-emerald-800 rounded-xl transition flex items-center gap-1.5"
                          >
                            <span>📄</span>
                            <span>{item.pdfFileName ? item.pdfFileName : 'View Menu PDF'} ↗</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => copyFormattedSocialPost(item)}
                          className="min-h-[38px] px-3 py-1.5 bg-[#1877F2] hover:bg-blue-700 text-xs font-bold text-white rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>📋</span>
                          <span>{copyFeedback === item.id ? 'Copied for Facebook!' : 'Copy for FB'}</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/news-events?post=${item.id}`}
                            target="_blank"
                            className="min-h-[38px] px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-200 transition flex items-center gap-1"
                          >
                            <span>⚡</span>
                            <span>View Live</span>
                          </Link>
                          <a
                            href="https://www.facebook.com/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[38px] px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-200 transition flex items-center gap-1"
                          >
                            <span>📘</span>
                            <span>Open FB</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Footer Brand */}
          <div className="pt-4 pb-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2 border-t border-slate-200">
            <SmartImage
              src="/images/the_ship_inn2.webp"
              alt="The Ship Inn Logo"
              className="h-6 w-auto opacity-70"
            />
            <span>The Ship Inn Porlock Weir • Staff Mobile Tool</span>
          </div>
        </main>
      </div>
    </div>
  )
}
