'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { trackPreferencesAction } from '@/lib/analytics'

function PreferencesFormInner() {
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [firstName, setFirstName] = useState('')
  const [isLocal, setIsLocal] = useState(false)
  const [submitting, setSubmitting] = useState<'idle' | 'save' | 'unsubscribe'>('idle')
  const [result, setResult] = useState<{ type: 'success' | 'error'; text: string; unsubscribed?: boolean } | null>(
    null
  )

  useEffect(() => {
    const prefillEmail = searchParams.get('email')
    if (prefillEmail) setEmail(prefillEmail)
  }, [searchParams])

  const submitPreferences = async (action: 'update' | 'unsubscribe') => {
    if (!email.trim()) {
      setResult({ type: 'error', text: 'Please enter the email address you receive our emails on.' })
      return
    }

    if (action === 'unsubscribe') {
      const ok = window.confirm(
        'Are you sure you would like to unsubscribe from The Ship Inn, Porlock Weir Newsletter?'
      )
      if (!ok) return
    }

    setSubmitting(action === 'unsubscribe' ? 'unsubscribe' : 'save')
    setResult(null)

    try {
      const res = await fetch('/api/newsletter/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          firstName: firstName.trim(),
          isLocal,
          action
        })
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        trackPreferencesAction(action, {
          is_local: isLocal,
          has_first_name: Boolean(firstName.trim()),
        })
        setResult({
          type: 'success',
          text: data.message || 'Your preferences have been updated.',
          unsubscribed: action === 'unsubscribe'
        })
      } else {
        setResult({
          type: 'error',
          text: data.error || 'Could not save your preferences. Please try again.'
        })
      }
    } catch {
      setResult({
        type: 'error',
        text: 'Network error. Please try again in a moment.'
      })
    } finally {
      setSubmitting('idle')
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
      {/* Header Banner */}
      <div className="bg-[#0a192f] px-6 py-8 text-center border-b-4 border-amber-500">
        <img
          src="/icons/ship-inn-email-logo.png"
          alt="The Ship Inn, Porlock Weir"
          className="w-16 h-16 mx-auto mb-3 rounded-full bg-white p-1.5 border-2 border-amber-400 shadow"
        />
        <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-amber-300 mb-1">
          THE SHIP INN &bull; PORLOCK WEIR
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">
          Update Your Newsletter Preferences
        </h1>
        <p className="text-sm text-slate-300 mt-2 max-w-md mx-auto">
          Add your name, let us know if you live locally for short-notice Food and Drink offers, or manage your
          subscription at any time.
        </p>
      </div>

      <div className="p-6 sm:p-8">
        {result?.type === 'success' ? (
          <div className="text-center space-y-5 py-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl">
              {result.unsubscribed ? '✓' : '⚓'}
            </div>
            <h2 className="font-serif text-2xl font-bold text-slate-900">
              {result.unsubscribed ? 'You Have Been Unsubscribed' : 'Thank You, Preferences Saved'}
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">{result.text}</p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/news-events"
                className="px-5 py-2.5 rounded-xl bg-[#0a192f] hover:bg-slate-800 text-amber-300 font-bold text-sm transition"
              >
                See What&apos;s On &rarr;
              </Link>
              <Link
                href="/"
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm transition"
              >
                Return to Homepage
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submitPreferences('update')
            }}
            className="space-y-5"
          >
            <div>
              <label htmlFor="pref-email" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Email Address *
              </label>
              <input
                id="pref-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label htmlFor="pref-name" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                First Name <span className="text-slate-400 font-normal normal-case">(optional)</span>
              </label>
              <input
                id="pref-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Sarah"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {/* Local Resident Toggle */}
            <label className="flex items-start gap-3.5 p-4 rounded-xl border-2 border-slate-200 hover:border-amber-400 bg-amber-50/40 cursor-pointer transition">
              <span className="relative inline-flex items-center shrink-0 mt-0.5">
                <input
                  type="checkbox"
                  checked={isLocal}
                  onChange={(e) => setIsLocal(e.target.checked)}
                  className="sr-only peer"
                />
                <span className="w-11 h-6 bg-slate-300 rounded-full peer-checked:bg-amber-500 transition-colors block" />
                <span className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform peer-checked:translate-x-5" />
              </span>
              <span className="text-sm text-slate-700 leading-snug">
                <strong className="text-slate-900 block mb-0.5">🏡 I&apos;m a Local (Exmoor / West Somerset)</strong>
                Tick this to also receive short-notice midweek Food and Drink offers, quiet-night specials, and last-minute harbour events.
              </span>
            </label>

            {result?.type === 'error' && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
                {result.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting !== 'idle'}
              className="w-full py-3.5 px-6 rounded-xl bg-[#0a192f] hover:bg-slate-800 text-amber-300 font-bold text-sm transition disabled:opacity-60 cursor-pointer"
            >
              {submitting === 'save' ? 'Saving Your Details…' : 'Save My Details & Preferences'}
            </button>

            <div className="pt-4 border-t border-slate-200 text-center">
              <p className="text-xs text-slate-500 mb-2">
                No longer wish to receive emails from The Ship Inn, Porlock Weir?
              </p>
              <button
                type="button"
                disabled={submitting !== 'idle'}
                onClick={() => submitPreferences('unsubscribe')}
                className="text-xs font-semibold text-slate-500 hover:text-red-600 underline transition disabled:opacity-60 cursor-pointer"
              >
                {submitting === 'unsubscribe' ? 'Unsubscribing…' : 'Unsubscribe from future emails'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default function PreferencesPage() {
  return (
    <main className="min-h-[80vh] bg-slate-100 py-12 px-4 sm:px-6">
      <div className="max-w-xl mx-auto">
        <Suspense
          fallback={
            <div className="bg-white rounded-2xl p-10 text-center text-slate-500 text-sm shadow">
              Loading preferences…
            </div>
          }
        >
          <PreferencesFormInner />
        </Suspense>
      </div>
    </main>
  )
}
