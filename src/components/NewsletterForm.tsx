'use client'
import { useState } from 'react'
import { trackFormSubmission } from '@/lib/analytics'

export default function NewsletterForm() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [isLocal, setIsLocal] = useState(false)

  async function handleSubmit(e: any) {
    e.preventDefault()
    setStatus('loading')
    const email = e.target.email.value
    const firstName = e.target.firstName?.value || ''

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, firstName, isLocal }),
      })
      if (res.ok) {
        setStatus('success')
        trackFormSubmission('newsletter_signup', {
          is_local: isLocal,
          has_first_name: Boolean(firstName.trim()),
          location: 'compact_form',
        })
      } else {
        setStatus('error')
      }
    } catch (err) {
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-4 text-sm font-semibold">
        {isLocal
          ? '🏡 You’re on the list (including Locals’ short-notice Food & Drink offers) — check your inbox.'
          : '⚓ You’re on the list — check your inbox for a welcome note from The Ship Inn.'}
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input
        name="firstName"
        type="text"
        placeholder="First name (optional)"
        className="w-full border border-stone-300 px-3 py-2 rounded-lg text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
      />
      <div className="flex gap-2">
        <input
          name="email"
          type="email"
          placeholder="Enter email for updates..."
          className="border border-stone-300 px-3 py-2.5 rounded-lg flex-1 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          required
        />
        <button
          type="submit"
          disabled={status === 'loading'}
          className="bg-blue-900 hover:bg-blue-800 text-white px-4 py-2.5 rounded-lg text-sm font-bold transition cursor-pointer disabled:opacity-60"
        >
          {status === 'loading' ? '...' : 'Sign Up'}
        </button>
      </div>

      {/* Local Resident Toggle */}
      <label className="flex items-center gap-2.5 bg-stone-50 hover:bg-amber-50/70 border border-stone-200 hover:border-amber-300 rounded-xl px-3 py-2 cursor-pointer transition">
        <span className="relative inline-flex items-center shrink-0">
          <input
            type="checkbox"
            checked={isLocal}
            onChange={(e) => setIsLocal(e.target.checked)}
            className="sr-only peer"
          />
          <span className="w-9 h-5 bg-slate-300 rounded-full peer-checked:bg-amber-500 transition-colors block" />
          <span className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform peer-checked:translate-x-4" />
        </span>
        <span className="text-xs text-slate-700 leading-snug">
          <strong className="text-slate-900">🏡 I&apos;m a Local</strong> — short-notice Food &amp; Drink offers
        </span>
      </label>

      {status === 'error' && (
        <p className="text-xs text-red-600 font-medium">Something went wrong — please try again.</p>
      )}
    </form>
  )
}
