'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import AdminHelpButton from '@/components/AdminHelpButton'

interface GalleryItem {
  slug: string
  title: string
  category: string
  description?: string
  coverImage: string
  status: string
  publishedAt?: string
}

interface StagedUploadItem {
  id: string
  slug: string
  title: string
  category: string
  description: string
  imagePath: string
  webpRepoPath: string
  webpBlobSha: string
  fileName: string
  sizeKb?: number
  previewUrl?: string
}

interface StagedRotationItem {
  slug: string
  title: string
  imagePath: string
  degrees: 90 | 180 | 270
}

interface StagedDeletionItem {
  slug: string
  title: string
}

const QUEUE_STORAGE_KEY = 'ship_inn_gallery_queue_v1'
const AUTO_PUBLISH_SECONDS = 180 // 3 minutes idle auto-publish countdown

const PRESET_CATEGORIES = [
  { id: 'Food & Drink', label: 'Food & Drink', icon: '🍽️' },
  { id: 'Interior', label: 'Interior & Bar', icon: '🪵' },
  { id: 'Exterior', label: 'Exterior & Garden', icon: '🏡' },
  { id: 'Rooms', label: 'Rooms & Cabins', icon: '🛏️' },
  { id: 'Surroundings', label: 'Surroundings & Exmoor', icon: '🌿' },
]

export default function AdminGalleryPage() {
  // Mode: single or batch
  const [uploadMode, setUploadMode] = useState<'single' | 'batch'>('single')

  // Single Upload State
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Interior')
  const [customCategory, setCustomCategory] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  // Batch Upload State
  const [batchFiles, setBatchFiles] = useState<File[]>([])
  const [batchCategory, setBatchCategory] = useState('Interior')
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number; successCount: number } | null>(null)

  // Status & List State
  const [isUploading, setIsUploading] = useState(false)
  const [result, setResult] = useState<{ success: boolean; message?: string; imagePath?: string; error?: string } | null>(null)
  const [items, setItems] = useState<GalleryItem[]>([])
  const [isLoadingItems, setIsLoadingItems] = useState(true)
  const [selectedFilter, setSelectedFilter] = useState('All')

  // Atomic Staging Queue State (persisted to localStorage)
  const [stagedUploads, setStagedUploads] = useState<StagedUploadItem[]>([])
  const [stagedRotations, setStagedRotations] = useState<Record<string, StagedRotationItem>>({})
  const [stagedDeletions, setStagedDeletions] = useState<Record<string, StagedDeletionItem>>({})
  const [isPublishingQueue, setIsPublishingQueue] = useState(false)
  const [secondsUntilAutoPublish, setSecondsUntilAutoPublish] = useState<number>(AUTO_PUBLISH_SECONDS)
  const [autoPublishPaused, setAutoPublishPaused] = useState(false)
  const [queueHydrated, setQueueHydrated] = useState(false)

  const singleFileInputRef = useRef<HTMLInputElement>(null)
  const batchFileInputRef = useRef<HTMLInputElement>(null)

  const totalQueuedCount =
    stagedUploads.length + Object.keys(stagedRotations).length + Object.keys(stagedDeletions).length

  // Hydrate persisted staging queue from localStorage on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(QUEUE_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed.uploads)) setStagedUploads(parsed.uploads)
        if (parsed.rotations && typeof parsed.rotations === 'object') setStagedRotations(parsed.rotations)
        if (parsed.deletions && typeof parsed.deletions === 'object') setStagedDeletions(parsed.deletions)
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setQueueHydrated(true)
    }
  }, [])

  // Persist staging queue (excluding ephemeral blob: preview URLs) to localStorage
  useEffect(() => {
    if (!queueHydrated) return
    try {
      if (totalQueuedCount === 0) {
        window.localStorage.removeItem(QUEUE_STORAGE_KEY)
      } else {
        const serializableUploads = stagedUploads.map(({ previewUrl: _omit, ...rest }) => rest)
        window.localStorage.setItem(
          QUEUE_STORAGE_KEY,
          JSON.stringify({
            uploads: serializableUploads,
            rotations: stagedRotations,
            deletions: stagedDeletions
          })
        )
      }
    } catch {
      // ignore storage quota errors
    }
  }, [queueHydrated, stagedUploads, stagedRotations, stagedDeletions, totalQueuedCount])

  // Warn user before closing tab with unpublished changes in queue
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (totalQueuedCount > 0) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [totalQueuedCount])

  // Load existing gallery items
  const fetchItems = async () => {
    setIsLoadingItems(true)
    try {
      const res = await fetch('/api/upload-gallery')
      const data = await res.json()
      if (data.success && data.items) {
        setItems(data.items)
      }
    } catch (err) {
      console.error('Failed to fetch gallery items:', err)
    } finally {
      setIsLoadingItems(false)
    }
  }

  useEffect(() => {
    fetchItems()
  }, [])

  const resetAutoPublishTimer = useCallback(() => {
    setSecondsUntilAutoPublish(AUTO_PUBLISH_SECONDS)
  }, [])

  // Publish entire staging queue in ONE atomic GitHub commit
  const handlePublishQueue = useCallback(async () => {
    if (isPublishingQueue) return
    const rotationList = Object.values(stagedRotations)
    const deletionList = Object.values(stagedDeletions)
    if (stagedUploads.length === 0 && rotationList.length === 0 && deletionList.length === 0) return

    setIsPublishingQueue(true)
    setResult(null)
    try {
      const res = await fetch('/api/admin/publish-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uploads: stagedUploads.map(({ previewUrl: _omit, ...rest }) => rest),
          rotations: rotationList,
          deletions: deletionList
        })
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        // Revoke local preview object URLs
        stagedUploads.forEach((u) => {
          if (u.previewUrl) URL.revokeObjectURL(u.previewUrl)
        })
        // Optimistically remove deleted items from current list
        const deletedSlugs = new Set(deletionList.map((d) => d.slug))
        if (deletedSlugs.size > 0) {
          setItems((prev) => prev.filter((item) => !deletedSlugs.has(item.slug)))
        }
        setStagedUploads([])
        setStagedRotations({})
        setStagedDeletions({})
        setAutoPublishPaused(false)
        setSecondsUntilAutoPublish(AUTO_PUBLISH_SECONDS)
        window.localStorage.removeItem(QUEUE_STORAGE_KEY)
        setResult({
          success: true,
          message:
            data.message ||
            'All queued gallery changes were published in 1 single atomic commit. Allow ~90 seconds for Vercel to finish the build.'
        })
      } else {
        setAutoPublishPaused(true)
        setResult({
          success: false,
          error: data.error || 'Could not publish queued changes. Your queue is preserved — please try again.'
        })
      }
    } catch (err) {
      setAutoPublishPaused(true)
      setResult({
        success: false,
        error:
          err instanceof Error
            ? `Network error publishing queue: ${err.message}. Your queue has been preserved.`
            : 'Network error publishing queue. Your queue has been preserved.'
      })
    } finally {
      setIsPublishingQueue(false)
    }
  }, [isPublishingQueue, stagedUploads, stagedRotations, stagedDeletions])

  // Idle auto-publish countdown (3 minutes, resets on any new edit/upload)
  useEffect(() => {
    if (totalQueuedCount === 0 || autoPublishPaused || isPublishingQueue || isUploading) return
    const timer = window.setInterval(() => {
      setSecondsUntilAutoPublish((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer)
          void handlePublishQueue()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [totalQueuedCount, autoPublishPaused, isPublishingQueue, isUploading, handlePublishQueue])

  const handleDiscardQueue = () => {
    if (
      !window.confirm(
        `Discard all ${totalQueuedCount} queued gallery change${totalQueuedCount === 1 ? '' : 's'} without publishing?`
      )
    ) {
      return
    }
    stagedUploads.forEach((u) => {
      if (u.previewUrl) URL.revokeObjectURL(u.previewUrl)
    })
    setStagedUploads([])
    setStagedRotations({})
    setStagedDeletions({})
    setAutoPublishPaused(false)
    setSecondsUntilAutoPublish(AUTO_PUBLISH_SECONDS)
    window.localStorage.removeItem(QUEUE_STORAGE_KEY)
    setResult({ success: true, message: 'Staging queue discarded. No changes were published.' })
  }

  // Stage a 90-degree clockwise rotation (instant CSS preview — 0 commits until Publish)
  const handleRotateItem = (item: GalleryItem) => {
    if (!item.coverImage) return
    setResult(null)
    setStagedRotations((prev) => {
      const existing = prev[item.slug]
      const nextDeg = ((existing?.degrees || 0) + 90) % 360
      if (nextDeg === 0) {
        const copy = { ...prev }
        delete copy[item.slug]
        return copy
      }
      return {
        ...prev,
        [item.slug]: {
          slug: item.slug,
          title: item.title,
          imagePath: item.coverImage,
          degrees: nextDeg as 90 | 180 | 270
        }
      }
    })
    resetAutoPublishTimer()
  }

  // Handle single file pick
  const handleSingleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected) {
      setFile(selected)
      setResult(null)
      const url = URL.createObjectURL(selected)
      setPreviewUrl(url)

      // Suggest title from filename if title is empty
      if (!title) {
        const cleanName = selected.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .replace(/\b\w/g, c => c.toUpperCase())
        setTitle(cleanName)
      }
    }
  }

  // Handle batch file pick
  const handleBatchFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files)
      setBatchFiles(prev => [...prev, ...newFiles])
      setResult(null)
    }
  }

  const removeBatchFile = (index: number) => {
    setBatchFiles(prev => prev.filter((_, i) => i !== index))
  }

  const activeCategory = category === 'custom' ? (customCategory || 'Other') : category

  // Single upload handler (stages GitHub blob only — zero commits until Publish)
  const handleSingleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) {
      setResult({ success: false, error: 'Please choose an image file to upload.' })
      return
    }

    setIsUploading(true)
    setResult(null)

    try {
      const finalTitle = title.trim() || 'Gallery Image'
      const formData = new FormData()
      formData.append('file', file)
      formData.append('title', finalTitle)

      const res = await fetch('/api/admin/gallery-stage-blob', {
        method: 'POST',
        body: formData
      })

      const data = await res.json()
      if (res.ok && data.success && data.webpBlobSha) {
        const localObjUrl = URL.createObjectURL(file)
        setStagedUploads((prev) => [
          ...prev,
          {
            id: `${data.slug}-${Date.now()}`,
            slug: data.slug,
            title: finalTitle,
            category: activeCategory,
            description: description.trim(),
            imagePath: data.imagePath,
            webpRepoPath: data.webpRepoPath,
            webpBlobSha: data.webpBlobSha,
            fileName: data.fileName,
            sizeKb: data.sizeKb,
            previewUrl: localObjUrl
          }
        ])
        resetAutoPublishTimer()
        setResult({
          success: true,
          message: `"${finalTitle}" optimised (${data.sizeKb} KB) and added to the Staging Queue. Add more photos or click Publish Now below.`
        })
        setFile(null)
        setPreviewUrl(null)
        setTitle('')
        setDescription('')
        if (singleFileInputRef.current) singleFileInputRef.current.value = ''
      } else {
        setResult({
          success: false,
          error: data.error || 'Failed to stage image. Please try again.'
        })
      }
    } catch (err) {
      setResult({
        success: false,
        error: err instanceof Error ? err.message : 'Network error during upload.'
      })
    } finally {
      setIsUploading(false)
    }
  }

  // Batch upload handler (stages each image blob sequentially — zero commits until Publish)
  const handleBatchUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (batchFiles.length === 0) {
      setResult({ success: false, error: 'Please select at least one image file.' })
      return
    }

    setIsUploading(true)
    setResult(null)
    setBatchProgress({ current: 0, total: batchFiles.length, successCount: 0 })

    let successCount = 0
    const newlyStaged: StagedUploadItem[] = []

    for (let i = 0; i < batchFiles.length; i++) {
      const currentFile = batchFiles[i]
      setBatchProgress({ current: i + 1, total: batchFiles.length, successCount })

      try {
        const autoTitle = currentFile.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .replace(/\b\w/g, c => c.toUpperCase())

        const formData = new FormData()
        formData.append('file', currentFile)
        formData.append('title', autoTitle)

        const res = await fetch('/api/admin/gallery-stage-blob', {
          method: 'POST',
          body: formData
        })
        const data = await res.json()
        if (res.ok && data.success && data.webpBlobSha) {
          successCount++
          newlyStaged.push({
            id: `${data.slug}-${Date.now()}-${i}`,
            slug: data.slug,
            title: autoTitle,
            category: batchCategory,
            description: '',
            imagePath: data.imagePath,
            webpRepoPath: data.webpRepoPath,
            webpBlobSha: data.webpBlobSha,
            fileName: data.fileName,
            sizeKb: data.sizeKb,
            previewUrl: URL.createObjectURL(currentFile)
          })
        }
      } catch (err) {
        console.error('Batch item stage error:', err)
      }
    }

    if (newlyStaged.length > 0) {
      setStagedUploads((prev) => [...prev, ...newlyStaged])
      resetAutoPublishTimer()
    }

    setResult({
      success: successCount > 0,
      message:
        successCount > 0
          ? `Staged ${successCount} of ${batchFiles.length} photo${batchFiles.length === 1 ? '' : 's'} into the queue (0 builds triggered yet). Click Publish Now below to commit all together.`
          : undefined,
      error: successCount === 0 ? 'Could not stage any images. Please check your connection and try again.' : undefined
    })

    setBatchFiles([])
    if (batchFileInputRef.current) batchFileInputRef.current.value = ''
    setIsUploading(false)
    setBatchProgress(null)
  }

  // Toggle staged deletion for an existing gallery item (0 commits until Publish)
  const handleDeleteItem = (slug: string, itemTitle: string) => {
    setStagedDeletions((prev) => {
      if (prev[slug]) {
        const copy = { ...prev }
        delete copy[slug]
        return copy
      }
      return {
        ...prev,
        [slug]: { slug, title: itemTitle }
      }
    })
    // If queued for deletion, clear any pending rotation for that slug
    setStagedRotations((prev) => {
      if (!prev[slug]) return prev
      const copy = { ...prev }
      delete copy[slug]
      return copy
    })
    resetAutoPublishTimer()
  }

  // Filter existing gallery items
  const uniqueCategories = ['All', ...Array.from(new Set(items.map(i => i.category || 'Other')))]
  const filteredItems = selectedFilter === 'All'
    ? items
    : items.filter(i => (i.category || 'Other').toLowerCase() === selectedFilter.toLowerCase())

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8 pt-28">
      <div className="max-w-6xl mx-auto space-y-8">

        {/* Top Header & Cross-Navigation Bar */}
        <div className="bg-white rounded-xl shadow-xs border border-gray-200 p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-ship-blue-100 text-ship-blue-800">
                  Website Admin
                </span>
                <span className="text-xs text-gray-500">The Ship Inn Porlock Weir</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 font-serif mt-1">
                Gallery Manager & Photo Uploader
              </h1>
              <p className="text-sm text-gray-600 mt-0.5">
                Upload new photos to the website gallery and synchronize them directly with Outstatic CMS
              </p>
            </div>

            {/* Quick Admin Navigation */}
            <div className="flex flex-wrap items-center gap-2">
              <AdminHelpButton topic="gallery" compact />
              <Link
                href="/admin"
                className="inline-flex items-center px-3.5 py-2 border border-slate-900 text-xs font-bold rounded-lg text-white bg-slate-900 hover:bg-blue-900 shadow-xs transition-colors"
              >
                ← Admin Home
              </Link>
              <Link
                href="/admin/menus"
                className="inline-flex items-center px-3.5 py-2 border border-gray-300 text-xs font-semibold rounded-lg text-gray-700 bg-white hover:bg-gray-50 shadow-xs transition-colors"
              >
                📋 Menu Manager
              </Link>
              <Link
                href="/outstatic"
                className="inline-flex items-center px-3.5 py-2 border border-gray-300 text-xs font-semibold rounded-lg text-gray-700 bg-white hover:bg-gray-50 shadow-xs transition-colors"
              >
                ⚡ Outstatic CMS
              </Link>
              <Link
                href="/gallery"
                target="_blank"
                className="inline-flex items-center px-3.5 py-2 border border-transparent text-xs font-semibold rounded-lg text-white bg-ship-blue-600 hover:bg-ship-blue-700 shadow-xs transition-colors"
              >
                👁️ View Live Gallery &rarr;
              </Link>
            </div>
          </div>
        </div>

        {/* Mode Selector Tabs */}
        <div className="flex border-b border-gray-200">
          <button
            type="button"
            onClick={() => setUploadMode('single')}
            className={`py-3 px-6 text-sm font-semibold border-b-2 transition-all ${
              uploadMode === 'single'
                ? 'border-ship-blue-600 text-ship-blue-700 bg-white rounded-t-lg border-t border-l border-r border-gray-200 -mb-px'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            📸 Single Photo Upload (Detailed)
          </button>
          <button
            type="button"
            onClick={() => setUploadMode('batch')}
            className={`py-3 px-6 text-sm font-semibold border-b-2 transition-all ${
              uploadMode === 'batch'
                ? 'border-ship-blue-600 text-ship-blue-700 bg-white rounded-t-lg border-t border-l border-r border-gray-200 -mb-px'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            📂 Batch Upload (Multiple Photos)
          </button>
        </div>

        {/* Single Photo Upload Form Card */}
        {uploadMode === 'single' && (
          <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
            <div className="bg-ship-blue-900 px-6 py-4 text-white flex justify-between items-center">
              <div>
                <h2 className="text-lg font-semibold">Add Single Gallery Photo to Queue</h2>
                <p className="text-xs text-blue-200 mt-0.5">Stage one or more photos, rotations, or deletions — then publish all together in 1 single build</p>
              </div>
            </div>

            <form onSubmit={handleSingleUpload} className="p-6 sm:p-8 space-y-6">

              {/* Category Selection */}
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-2">
                  1. Select Gallery Category <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {PRESET_CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`px-3 py-2.5 text-xs font-medium rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-1 ${
                        category === cat.id
                          ? 'border-ship-blue-600 bg-ship-blue-50 text-ship-blue-900 ring-2 ring-ship-blue-500 shadow-xs'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <span className="text-base">{cat.icon}</span>
                      <span>{cat.label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCategory('custom')}
                    className={`px-3 py-2.5 text-xs font-medium rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-1 ${
                      category === 'custom'
                        ? 'border-ship-blue-600 bg-ship-blue-50 text-ship-blue-900 ring-2 ring-ship-blue-500 shadow-xs'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <span className="text-base">✏️</span>
                    <span>Custom</span>
                  </button>
                </div>

                {category === 'custom' && (
                  <div className="mt-3">
                    <input
                      type="text"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="Enter custom category name (e.g. Events, Harbour Views)"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-ship-blue-500 focus:border-ship-blue-500"
                    />
                  </div>
                )}
              </div>

              {/* Image File Picker & Live Preview */}
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-2">
                  2. Choose Image File <span className="text-red-500">*</span>
                </label>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                  {/* Drop area */}
                  <div className="flex justify-center px-6 pt-5 pb-6 border-2 border-dashed border-gray-300 rounded-xl hover:border-ship-blue-400 transition-colors bg-gray-50/50">
                    <div className="space-y-2 text-center">
                      <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <div className="flex text-sm text-gray-600 justify-center">
                        <label
                          htmlFor="single-image-upload"
                          className="relative cursor-pointer bg-white rounded-md font-semibold text-ship-blue-600 hover:text-ship-blue-500 px-3.5 py-1.5 border border-gray-200 shadow-xs"
                        >
                          <span>Browse Image</span>
                          <input
                            ref={singleFileInputRef}
                            id="single-image-upload"
                            name="single-image-upload"
                            type="file"
                            accept="image/webp,image/jpeg,image/png,image/avif,image/gif"
                            className="sr-only"
                            onChange={handleSingleFileChange}
                          />
                        </label>
                      </div>
                      <p className="text-xs text-gray-500">
                        Supports WebP, JPG, PNG, AVIF (Max 20MB)
                      </p>
                    </div>
                  </div>

                  {/* Thumbnail Preview */}
                  <div className="bg-gray-100 rounded-xl p-4 border border-gray-200 flex flex-col items-center justify-center min-h-[160px]">
                    {previewUrl ? (
                      <div className="relative w-full text-center">
                        <img
                          src={previewUrl}
                          alt="Preview"
                          className="max-h-48 mx-auto rounded-lg shadow-xs object-contain"
                        />
                        <p className="text-xs font-medium text-gray-600 mt-2">
                          {file?.name} ({(file ? file.size / (1024 * 1024) : 0).toFixed(2)} MB)
                        </p>
                      </div>
                    ) : (
                      <div className="text-center text-gray-400">
                        <p className="text-sm">Image preview will appear here</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Title & Caption */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-1">
                    3. Photo Title / Alt Text <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Roaring Fireplace in the Bar Area"
                    required
                    className="w-full px-3.5 py-2 border border-gray-300 rounded-lg shadow-xs focus:ring-ship-blue-500 focus:border-ship-blue-500 text-sm"
                  />
                  <span className="text-xs text-gray-500 mt-1 block">Used for the photo caption and accessibility / Google SEO</span>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-1">
                    4. Description / Caption (Optional)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Cozy seating with wood burning fire on chilly days"
                    className="w-full px-3.5 py-2 border border-gray-300 rounded-lg shadow-xs focus:ring-ship-blue-500 focus:border-ship-blue-500 text-sm"
                  />
                  <span className="text-xs text-gray-500 mt-1 block">Shown inside the lightbox popup when a visitor clicks the photo</span>
                </div>
              </div>

              {/* Feedback Alert */}
              {result && (
                <div className={`p-4 rounded-xl text-sm ${result.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
                  <p className="font-semibold">{result.message || result.error}</p>
                  {result.imagePath && (
                    <div className="mt-2 flex items-center space-x-3">
                      <a
                        href={result.imagePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-emerald-700 underline hover:text-emerald-900"
                      >
                        &rarr; View Uploaded Image File
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Submit Button */}
              <div className="flex justify-end pt-4 border-t border-gray-100">
                <button
                  type="submit"
                  disabled={isUploading || !file}
                  className={`inline-flex items-center px-6 py-3 border border-transparent text-sm font-semibold rounded-lg text-white shadow-xs ${
                    isUploading || !file
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-ship-blue-600 hover:bg-ship-blue-700 focus:outline-hidden focus:ring-2 focus:ring-offset-2 focus:ring-ship-blue-500'
                  }`}
                >
                  {isUploading ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Staging Photo to Queue...
                    </>
                  ) : (
                    '+ Add Photo to Publish Queue'
                  )}
                </button>
              </div>

            </form>
          </div>
        )}

        {/* Batch Photo Upload Form Card */}
        {uploadMode === 'batch' && (
          <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
            <div className="bg-ship-blue-900 px-6 py-4 text-white">
              <h2 className="text-lg font-semibold">Batch Upload Multiple Photos</h2>
              <p className="text-xs text-blue-200 mt-0.5">Select multiple images at once to add them to a single category</p>
            </div>

            <form onSubmit={handleBatchUpload} className="p-6 sm:p-8 space-y-6">
              
              {/* Category */}
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-2">
                  Category for All Selected Photos
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {PRESET_CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setBatchCategory(cat.id)}
                      className={`px-3 py-2.5 text-xs font-medium rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-1 ${
                        batchCategory === cat.id
                          ? 'border-ship-blue-600 bg-ship-blue-50 text-ship-blue-900 ring-2 ring-ship-blue-500 shadow-xs'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <span className="text-base">{cat.icon}</span>
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Multi-file picker */}
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-2">
                  Choose Multiple Images
                </label>
                <div className="flex justify-center px-6 pt-5 pb-6 border-2 border-dashed border-gray-300 rounded-xl hover:border-ship-blue-400 transition-colors bg-gray-50/50">
                  <div className="space-y-2 text-center">
                    <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <div className="flex text-sm text-gray-600 justify-center">
                      <label
                        htmlFor="batch-image-upload"
                        className="relative cursor-pointer bg-white rounded-md font-semibold text-ship-blue-600 hover:text-ship-blue-500 px-4 py-2 border border-gray-200 shadow-xs"
                      >
                        <span>Select Multiple Images</span>
                        <input
                          ref={batchFileInputRef}
                          id="batch-image-upload"
                          name="batch-image-upload"
                          type="file"
                          multiple
                          accept="image/webp,image/jpeg,image/png,image/avif"
                          className="sr-only"
                          onChange={handleBatchFilesChange}
                        />
                      </label>
                    </div>
                    <p className="text-xs text-gray-500">
                      Hold Ctrl or Shift to choose multiple photos
                    </p>
                  </div>
                </div>
              </div>

              {/* Selected Files List */}
              {batchFiles.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                    Selected Photos ({batchFiles.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-60 overflow-y-auto p-1">
                    {batchFiles.map((f, index) => (
                      <div key={index} className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg border border-gray-200 text-xs">
                        <div className="truncate mr-2">
                          <p className="font-medium text-gray-800 truncate">{f.name}</p>
                          <p className="text-gray-500">{(f.size / (1024 * 1024)).toFixed(2)} MB</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeBatchFile(index)}
                          className="text-red-500 hover:text-red-700 font-semibold p-1"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Batch progress */}
              {batchProgress && (
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex justify-between text-xs font-semibold text-blue-900 mb-1">
                    <span>Uploading photo {batchProgress.current} of {batchProgress.total}...</span>
                    <span>{Math.round((batchProgress.current / batchProgress.total) * 100)}%</span>
                  </div>
                  <div className="w-full bg-blue-200 rounded-full h-2">
                    <div
                      className="bg-ship-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                    ></div>
                  </div>
                </div>
              )}

              {/* Result alert */}
              {result && (
                <div className={`p-4 rounded-xl text-sm ${result.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
                  <p className="font-semibold">{result.message || result.error}</p>
                </div>
              )}

              {/* Submit */}
              <div className="flex justify-end pt-4 border-t border-gray-100">
                <button
                  type="submit"
                  disabled={isUploading || batchFiles.length === 0}
                  className={`inline-flex items-center px-6 py-3 border border-transparent text-sm font-semibold rounded-lg text-white shadow-xs ${
                    isUploading || batchFiles.length === 0
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-ship-blue-600 hover:bg-ship-blue-700 focus:outline-hidden'
                  }`}
                >
                  {isUploading ? 'Staging Batch to Queue...' : `+ Add ${batchFiles.length} Photo${batchFiles.length === 1 ? '' : 's'} to Publish Queue`}
                </button>
              </div>

            </form>
          </div>
        )}

        {/* Staged New Uploads Queue Preview (Pending Single Atomic Commit) */}
        {stagedUploads.length > 0 && (
          <div className="bg-amber-50/80 border-2 border-amber-300 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-amber-950 font-serif">
                  Staged New Photos ({stagedUploads.length}) — Ready for Single Commit
                </h2>
                <p className="text-xs text-amber-800">
                  These images are already optimised and staged. Edit titles below or click Publish Now in the bottom bar to deploy all changes in one build.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {stagedUploads.map((u, idx) => (
                <div key={u.id} className="bg-white border border-amber-200 rounded-xl overflow-hidden shadow-xs flex flex-col">
                  <div className="relative h-36 bg-slate-100 overflow-hidden">
                    {u.previewUrl ? (
                      <img src={u.previewUrl} alt={u.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 px-3 text-center">
                        Staged on GitHub ({u.fileName})
                      </div>
                    )}
                    <span className="absolute top-2 left-2 bg-amber-500 text-slate-950 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      Queued #{idx + 1}
                    </span>
                  </div>
                  <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={u.title}
                        onChange={(e) => {
                          const val = e.target.value
                          setStagedUploads((prev) =>
                            prev.map((item) => (item.id === u.id ? { ...item, title: val } : item))
                          )
                          resetAutoPublishTimer()
                        }}
                        className="w-full px-2 py-1 text-xs font-semibold text-slate-900 border border-slate-200 rounded-md focus:outline-none focus:border-amber-500"
                      />
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span className="font-semibold text-ship-blue-700">{u.category}</span>
                        {u.sizeKb ? <span>{u.sizeKb} KB WebP</span> : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (u.previewUrl) URL.revokeObjectURL(u.previewUrl)
                        setStagedUploads((prev) => prev.filter((item) => item.id !== u.id))
                        resetAutoPublishTimer()
                      }}
                      className="text-[11px] font-semibold text-red-600 hover:text-red-800 text-left cursor-pointer"
                    >
                      ✕ Remove from Queue
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Existing Gallery Images Manager & Browser */}
        <div className={`bg-white rounded-xl shadow-xs border border-gray-200 p-6 sm:p-8 ${totalQueuedCount > 0 ? 'mb-28' : ''}`}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-6 border-b border-gray-200 gap-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900 font-serif">Current Gallery Photos ({items.length})</h2>
              <p className="text-xs text-gray-500 mt-0.5">Manage live photos, delete, or jump to Outstatic CMS</p>
            </div>
            <button
              type="button"
              onClick={fetchItems}
              disabled={isLoadingItems}
              className="inline-flex items-center px-3 py-1.5 border border-gray-300 text-xs font-medium rounded-lg text-gray-700 bg-white hover:bg-gray-50 shadow-xs"
            >
              🔄 Refresh List
            </button>
          </div>

          {/* Filter tabs */}
          <div className="flex flex-wrap gap-2 pt-6 pb-4">
            {uniqueCategories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedFilter(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  selectedFilter.toLowerCase() === cat.toLowerCase()
                    ? 'bg-ship-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {cat} ({cat === 'All' ? items.length : items.filter(i => (i.category || 'Other').toLowerCase() === cat.toLowerCase()).length})
              </button>
            ))}
          </div>

          {/* Items Grid */}
          {isLoadingItems ? (
            <div className="py-12 text-center text-gray-500">
              <svg className="animate-spin h-8 w-8 text-ship-blue-600 mx-auto mb-2" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Loading gallery collection...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-12 text-center text-gray-400">
              No photos found in this category.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
              {filteredItems.map(item => {
                const cleanSrc = (item.coverImage || '').replace(/^\/+/, '/')
                const fileName = cleanSrc ? cleanSrc.split('/').pop() || '' : ''
                const queuedRot = stagedRotations[item.slug]
                const isQueuedDelete = Boolean(stagedDeletions[item.slug])
                return (
                <div
                  key={item.slug}
                  className={`group rounded-xl overflow-hidden flex flex-col shadow-xs transition-all border ${
                    isQueuedDelete
                      ? 'bg-red-50/70 border-red-300 opacity-70'
                      : queuedRot
                        ? 'bg-amber-50/50 border-amber-400 ring-1 ring-amber-300'
                        : 'bg-gray-50 border-gray-200 hover:shadow-md'
                  }`}
                >
                  <div className="relative h-44 bg-gray-200 overflow-hidden flex items-center justify-center">
                    {cleanSrc ? (
                      <img
                        src={cleanSrc}
                        alt={item.title}
                        style={
                          queuedRot
                            ? { transform: `rotate(${queuedRot.degrees}deg)`, transition: 'transform 0.25s ease' }
                            : undefined
                        }
                        className="w-full h-full object-cover transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                        No image source
                      </div>
                    )}
                    <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                      <span className="bg-black/60 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded-md">
                        {item.category}
                      </span>
                      {queuedRot && (
                        <span className="bg-amber-400 text-slate-950 text-[10px] font-bold px-2 py-0.5 rounded-md shadow">
                          Staged: +{queuedRot.degrees}°
                        </span>
                      )}
                      {isQueuedDelete && (
                        <span className="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow">
                          Queued for Delete
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="font-semibold text-gray-900 text-xs line-clamp-1" title={item.title}>
                        {item.title}
                      </h4>
                      {fileName && (
                        <p
                          className="text-[10px] font-mono text-ship-blue-700 bg-ship-blue-50 border border-ship-blue-100 rounded px-1.5 py-0.5 mt-1 truncate"
                          title={fileName}
                        >
                          {fileName}
                        </p>
                      )}
                      {item.description && (
                        <p className="text-[11px] text-gray-500 line-clamp-2 mt-1">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-gray-200 text-xs">
                      <button
                        type="button"
                        onClick={() => handleRotateItem(item)}
                        disabled={isQueuedDelete || !item.coverImage}
                        className="text-amber-700 hover:text-amber-900 font-semibold text-[11px] cursor-pointer disabled:opacity-40"
                        title="Stage a 90-degree clockwise rotation (tap multiple times for 180° or 270°)"
                      >
                        {queuedRot ? `↻ Rotate (${queuedRot.degrees}°)` : '↻ Rotate 90°'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.slug, item.title)}
                        className={`font-medium text-[11px] cursor-pointer ${
                          isQueuedDelete ? 'text-emerald-700 hover:text-emerald-900 font-bold' : 'text-red-500 hover:text-red-700'
                        }`}
                      >
                        {isQueuedDelete ? '↩ Undo Delete' : '🗑️ Delete'}
                      </button>
                    </div>
                  </div>
                </div>
                )
              })}
            </div>
          )}

        </div>

      </div>

      {/* Persistent Floating Dark Glassmorphism Publish Bar */}
      {totalQueuedCount > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-4xl">
          <div className="bg-[#0a192f]/95 backdrop-blur-md text-white border border-amber-400/50 rounded-2xl shadow-2xl px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-sm font-bold text-white">
                  {stagedUploads.length > 0 ? `${stagedUploads.length} upload${stagedUploads.length === 1 ? '' : 's'}` : ''}
                  {stagedUploads.length > 0 && (Object.keys(stagedRotations).length > 0 || Object.keys(stagedDeletions).length > 0) ? ', ' : ''}
                  {Object.keys(stagedRotations).length > 0 ? `${Object.keys(stagedRotations).length} rotation${Object.keys(stagedRotations).length === 1 ? '' : 's'}` : ''}
                  {Object.keys(stagedRotations).length > 0 && Object.keys(stagedDeletions).length > 0 ? ', ' : ''}
                  {Object.keys(stagedDeletions).length > 0 ? `${Object.keys(stagedDeletions).length} deletion${Object.keys(stagedDeletions).length === 1 ? '' : 's'}` : ''}
                  {' queued'}
                </span>
                <span className="text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 rounded-full">
                  1 Single Vercel Build
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {isPublishingQueue
                  ? 'Creating single atomic commit on GitHub...'
                  : autoPublishPaused
                    ? 'Auto-publish paused — click Publish Now when ready.'
                    : `Auto-publishing in ${String(Math.floor(secondsUntilAutoPublish / 60)).padStart(2, '0')}:${String(secondsUntilAutoPublish % 60).padStart(2, '0')} (resets on any edit)`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isPublishingQueue}
                onClick={() => setAutoPublishPaused((prev) => !prev)}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 border border-white/15 transition cursor-pointer disabled:opacity-50"
              >
                {autoPublishPaused ? '▶ Resume Timer' : '⏸ Pause'}
              </button>
              <button
                type="button"
                disabled={isPublishingQueue}
                onClick={handleDiscardQueue}
                className="px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-xs font-semibold text-red-200 border border-red-400/30 transition cursor-pointer disabled:opacity-50"
              >
                Discard Queue
              </button>
              <button
                type="button"
                disabled={isPublishingQueue}
                onClick={() => void handlePublishQueue()}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 text-xs sm:text-sm font-bold shadow-lg transition cursor-pointer disabled:opacity-60"
              >
                {isPublishingQueue ? 'Publishing...' : 'Publish Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
