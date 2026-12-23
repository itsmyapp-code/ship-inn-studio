'use client'

import { useState, FormEvent } from 'react'
import { trackFormSubmission } from '@/lib/analytics'

export default function NewsletterSignup() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [isLocal, setIsLocal] = useState(false)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setStatus('loading')

    const formData = new FormData(e.currentTarget)
    const email = formData.get('email')
    const firstName = formData.get('firstName')

    try {
      const response = await fetch('/api/newsletter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, firstName, isLocal }),
      })

      if (response.ok) {
        setStatus('success')
        trackFormSubmission('newsletter_signup', {
          is_local: isLocal,
          has_first_name: Boolean(String(firstName || '').trim()),
          location: 'newsletter_banner',
        })
      } else {
        setStatus('error')
      }
    } catch (error) {
      setStatus('error')
    }
  }

  return (
    <section className="py-16 bg-gradient-to-r from-blue-600 to-blue-800">
      <div className="max-w-4xl mx-auto text-center px-6">
        <h2 className="text-3xl font-bold text-white mb-4">
          Stay Connected with The Ship Inn
        </h2>
        <p className="text-xl text-ship-blue-100 mb-8">
          Get the latest news, special offers, and events delivered to your inbox
        </p>

        {status === 'success' ? (
          <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-6 text-white max-w-lg mx-auto">
            <h3 className="text-xl font-bold mb-2">
              {isLocal ? '🏡 Welcome to the Locals’ List' : '⚓ Thank you for subscribing'}
            </h3>
            <p className="text-blue-100 text-sm">
              {isLocal
                ? 'You’ve been added to our mailing list & Locals’ short-notice Food & Drink offers — check your inbox for a welcome note.'
                : 'You’ve been added to The Ship Inn, Porlock Weir – Newsletter — check your inbox for a welcome note.'}
            </p>
          </div>
        ) : (
          <form className="max-w-xl mx-auto space-y-4" onSubmit={handleSubmit}>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                name="firstName"
                placeholder="First name (optional)"
                className="sm:w-44 px-4 py-3 rounded-lg border border-gray-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:border-transparent"
              />
              <input
                type="email"
                name="email"
                placeholder="Enter your email address"
                required
                className="flex-1 px-4 py-3 rounded-lg border border-gray-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:border-transparent"
              />
              <button
                type="submit"
                disabled={status === 'loading'}
                className="bg-yellow-400 hover:bg-yellow-500 text-blue-950 px-8 py-3 rounded-lg font-bold transition-colors duration-200 whitespace-nowrap disabled:opacity-70 cursor-pointer"
              >
                {status === 'loading' ? 'Subscribing...' : 'Subscribe'}
              </button>
            </div>

            {/* Local Resident Toggle */}
            <label className="flex items-center justify-center gap-3 bg-white/10 hover:bg-white/15 border border-white/25 rounded-xl px-4 py-2.5 cursor-pointer transition text-left">
              <span className="relative inline-flex items-center shrink-0">
                <input
                  type="checkbox"
                  checked={isLocal}
                  onChange={(e) => setIsLocal(e.target.checked)}
                  className="sr-only peer"
                />
                <span className="w-10 h-5 bg-white/30 rounded-full peer-checked:bg-yellow-400 transition-colors block" />
                <span className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform peer-checked:translate-x-5" />
              </span>
              <span className="text-xs sm:text-sm text-white font-medium leading-snug">
                <strong>🏡 I&apos;m a Local</strong> <span className="text-blue-100">(Exmoor / West Somerset) — send me short-notice Food &amp; Drink offers</span>
              </span>
            </label>

            {status === 'error' && (
              <p className="text-red-200 text-sm">
                Something went wrong. Please try again later.
              </p>
            )}
            <p className="text-blue-200 text-sm">
              We respect your privacy. Unsubscribe in 1 click at any time.
            </p>
          </form>
        )}
      </div>
    </section>
  )
}
