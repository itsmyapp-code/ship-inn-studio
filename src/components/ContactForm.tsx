'use client'

import { useState, useEffect, FormEvent, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { trackFormSubmission } from '@/lib/analytics'

const VALID_ENQUIRY_TYPES = new Set([
  'room-booking',
  'restaurant-reservation',
  'event-enquiry',
  'general-enquiry',
  'gift-voucher',
  'group-booking',
])

function resolveEnquiryType(rawType: string | null): string {
  if (!rawType) return ''
  const lower = rawType.toLowerCase().trim()
  if (VALID_ENQUIRY_TYPES.has(lower)) return lower
  if (lower === 'room' || lower === 'rooms' || lower === 'stay') return 'room-booking'
  if (lower === 'dining' || lower === 'table' || lower === 'restaurant' || lower === 'food') {
    return 'restaurant-reservation'
  }
  if (lower === 'event' || lower === 'events') return 'event-enquiry'
  if (lower === 'voucher' || lower === 'gift') return 'gift-voucher'
  if (lower === 'group') return 'group-booking'
  return 'general-enquiry'
}

function buildStarterMessage(params: {
  enquiryType: string
  room: string | null
  menu: string | null
  event: string | null
  customMessage: string | null
}): string {
  if (params.customMessage) return params.customMessage

  if (params.enquiryType === 'room-booking') {
    const roomLine = params.room
      ? `Hello, I would like to check availability for ${params.room} at The Ship Inn.`
      : 'Hello, I would like to check room availability at The Ship Inn.'
    return `${roomLine}\n\nPreferred check-in date:\nNumber of nights:\nNumber of guests:\nBringing a dog (Yes/No):`
  }

  if (params.enquiryType === 'restaurant-reservation') {
    const intro = params.menu
      ? `Hello, I have just been looking at your ${params.menu} and would like to enquire about booking a table.`
      : params.event
      ? `Hello, I would like to enquire about booking a table for ${params.event}.`
      : 'Hello, I would like to enquire about booking a table at The Ship Inn.'
    return `${intro}\n\nPreferred date:\nPreferred time:\nNumber of guests:\nAny dietary requirements:`
  }

  if (params.enquiryType === 'event-enquiry' && params.event) {
    return `Hello, I would like to enquire about ${params.event} at The Ship Inn.\n\nNumber of guests:\nQuestions or requirements:`
  }

  return ''
}

function ContactFormInner() {
  const searchParams = useSearchParams()
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [enquiryType, setEnquiryType] = useState('')
  const [message, setMessage] = useState('')
  const [prefillBanner, setPrefillBanner] = useState<string | null>(null)
  const [sourceTag, setSourceTag] = useState<string>('direct')

  useEffect(() => {
    const typeParam = searchParams.get('type')
    const roomParam = searchParams.get('room')
    const menuParam = searchParams.get('menu')
    const eventParam = searchParams.get('event')
    const customMsg = searchParams.get('message')
    const sourceParam = searchParams.get('source')

    if (sourceParam) setSourceTag(sourceParam)

    const resolvedType = resolveEnquiryType(typeParam)
    if (resolvedType) {
      setEnquiryType(resolvedType)
    }

    const starter = buildStarterMessage({
      enquiryType: resolvedType,
      room: roomParam,
      menu: menuParam,
      event: eventParam,
      customMessage: customMsg,
    })

    if (starter) {
      setMessage(starter)
    }

    if (roomParam) {
      setPrefillBanner(`Pre-filled for ${roomParam} availability enquiry — just add your dates and contact details below.`)
    } else if (menuParam) {
      setPrefillBanner(`Pre-filled for a table booking enquiry (${menuParam}) — just add your preferred date, time, and party size below.`)
    } else if (eventParam) {
      setPrefillBanner(`Pre-filled for ${eventParam} — just add your details below.`)
    } else if (resolvedType === 'room-booking') {
      setPrefillBanner('Pre-filled for a room availability enquiry — just add your preferred dates below.')
    } else if (resolvedType === 'restaurant-reservation') {
      setPrefillBanner('Pre-filled for a table booking enquiry — just add your preferred date, time, and party size below.')
    }
  }, [searchParams])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setStatus('submitting')

    const form = e.currentTarget
    const formData = new FormData(form)
    const data = Object.fromEntries(formData.entries())

    const formspreeId = process.env.NEXT_PUBLIC_FORMSPREE_ID || 'xrezadnw'

    if (!formspreeId) {
      console.error('Formspree ID is not set in environment variables.')
      setStatus('error')
      return
    }

    try {
      const response = await fetch(`https://formspree.io/f/${formspreeId}`, {
        method: 'POST',
        body: JSON.stringify(data),
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
      })

      if (response.ok) {
        setStatus('success')
        trackFormSubmission('contact_form', {
          enquiry_type: (data.enquiryType as string) || 'general-enquiry',
          has_phone: Boolean(data.phone),
          source: sourceTag,
        })
        form.reset()
        setEnquiryType('')
        setMessage('')
        setPrefillBanner(null)
      } else {
        setStatus('error')
      }
    } catch {
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-8 text-center">
        <h3 className="text-2xl font-semibold text-green-800 mb-4">Message Sent</h3>
        <p className="text-green-700 mb-6">
          Thank you for contacting us. We have received your message and will get back to you shortly.
        </p>
        <button
          onClick={() => setStatus('idle')}
          className="bg-green-600 hover:bg-green-700 text-white py-2 px-6 rounded-md font-semibold transition-colors cursor-pointer"
        >
          Send Another Message
        </button>
      </div>
    )
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      {prefillBanner && (
        <div className="bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm rounded-xl px-4 py-3 font-medium">
          {prefillBanner}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 mb-1">
            First Name
          </label>
          <input
            type="text"
            id="firstName"
            name="firstName"
            required
            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-ship-blue-500"
          />
        </div>
        <div>
          <label htmlFor="lastName" className="block text-sm font-medium text-gray-700 mb-1">
            Last Name
          </label>
          <input
            type="text"
            id="lastName"
            name="lastName"
            required
            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-ship-blue-500"
          />
        </div>
      </div>

      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
          Email Address
        </label>
        <input
          type="email"
          id="email"
          name="email"
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-ship-blue-500"
        />
      </div>

      <div>
        <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
          Phone Number
        </label>
        <input
          type="tel"
          id="phone"
          name="phone"
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-ship-blue-500"
        />
      </div>

      <div>
        <label htmlFor="enquiryType" className="block text-sm font-medium text-gray-700 mb-1">
          Enquiry Type
        </label>
        <select
          id="enquiryType"
          name="enquiryType"
          value={enquiryType}
          onChange={(e) => setEnquiryType(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-ship-blue-500 bg-white"
        >
          <option value="">Please select...</option>
          <option value="room-booking">Room Booking</option>
          <option value="restaurant-reservation">Restaurant Reservation</option>
          <option value="event-enquiry">Event Enquiry</option>
          <option value="general-enquiry">General Enquiry</option>
          <option value="gift-voucher">Gift Voucher</option>
          <option value="group-booking">Group Booking</option>
        </select>
      </div>

      <div>
        <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-1">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          rows={6}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Please tell us about your enquiry, including preferred dates if booking accommodation..."
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-ship-blue-500"
        ></textarea>
      </div>

      <button
        type="submit"
        disabled={status === 'submitting'}
        className="w-full bg-ship-blue-600 hover:bg-ship-blue-700 text-white py-3 px-4 rounded-md font-semibold transition-colors disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
      >
        {status === 'submitting' ? 'Sending...' : 'Send Message'}
      </button>

      {status === 'error' && (
        <p className="text-red-600 text-center mt-4">
          Sorry, there was an error sending your message. Please try again or call us directly.
        </p>
      )}
    </form>
  )
}

export default function ContactForm() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-500">
          Loading enquiry form...
        </div>
      }
    >
      <ContactFormInner />
    </Suspense>
  )
}
