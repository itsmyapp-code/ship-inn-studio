'use client'

import { track } from '@vercel/analytics'

type AllowedValue = string | number | boolean | null | undefined

/**
 * Tracks a custom event in both Vercel Web Analytics and Google Analytics (if active)
 */
export function trackEvent(
  name: string,
  properties?: Record<string, AllowedValue>
) {
  if (typeof window === 'undefined') return

  // 1. Vercel Web Analytics
  try {
    track(name, properties)
  } catch (error) {
    console.debug('[Vercel Analytics] Event track error:', error)
  }

  // 2. Google Analytics 4 (via gtag if loaded)
  try {
    if (typeof window.gtag === 'function') {
      const sanitizedProps: Record<string, AllowedValue> = {}
      if (properties) {
        Object.entries(properties).forEach(([key, val]) => {
          sanitizedProps[key.replace(/\s+/g, '_').toLowerCase()] = val
        })
      }
      const gaEventName = name.replace(/\s+/g, '_').toLowerCase()
      window.gtag('event', gaEventName, sanitizedProps)
    }
  } catch (error) {
    console.debug('[GA4] Event track error:', error)
  }
}

/**
 * Track when a visitor clicks a telephone link (Click-to-Call)
 */
export function trackPhoneCall(location: string, phone: string = '01643 863288') {
  trackEvent('Phone Call Click', {
    location,
    phone,
    page: typeof window !== 'undefined' ? window.location.pathname : '',
  })
}

/**
 * Track when a visitor clicks a direct email link
 */
export function trackEmailClick(location: string, email: string = 'hello@theshipinnporlockweir.co.uk') {
  trackEvent('Direct Email Click', {
    location,
    email,
    page: typeof window !== 'undefined' ? window.location.pathname : '',
  })
}

/**
 * Track when a form is submitted (Contact, Booking enquiry, Newsletter)
 */
export function trackFormSubmission(
  formType: 'contact_form' | 'newsletter_signup' | 'booking_enquiry',
  details?: Record<string, AllowedValue>
) {
  const eventName = formType === 'newsletter_signup'
    ? 'Newsletter Signup'
    : formType === 'contact_form'
    ? 'Contact Form Submission'
    : 'Booking Enquiry Submission'

  trackEvent(eventName, {
    form_type: formType,
    page: typeof window !== 'undefined' ? window.location.pathname : '',
    ...details,
  })
}

/**
 * Track when a visitor clicks to open Google Maps for directions
 */
export function trackDirectionsClick(location: string = 'contact_page') {
  trackEvent('Google Maps Directions Click', {
    location,
    destination: 'The Ship Inn Porlock Weir TA24 8PB',
    page: typeof window !== 'undefined' ? window.location.pathname : '',
  })
}

/**
 * Track when a visitor clicks a Homepage Feature CTA card/button
 */
export function trackFeatureClick(feature: string, targetUrl: string) {
  const eventName = feature.endsWith('Click') ? feature : `${feature} Click`
  trackEvent(eventName, {
    feature,
    target_url: targetUrl,
    page: typeof window !== 'undefined' ? window.location.pathname : '/',
  })
}

/**
 * Track when a visitor opens or downloads a PDF menu
 */
export function trackMenuClick(menuTitle: string, menuUrl: string) {
  trackEvent('Menu PDF Click', {
    menu_title: menuTitle,
    menu_url: menuUrl,
    page: typeof window !== 'undefined' ? window.location.pathname : '/food-drink',
  })
}

/**
 * Track Homepage Hero CTA button clicks
 */
export function trackHeroCta(buttonName: string, targetUrl: string) {
  trackEvent('Hero CTA Click', {
    button_name: buttonName,
    target_url: targetUrl,
    page: typeof window !== 'undefined' ? window.location.pathname : '/',
  })
}

/**
 * Track promotional banner/card clicks (e.g., Saturday BBQ)
 */
export function trackPromoClick(promoName: string, targetUrl: string) {
  trackEvent('Promo Banner Click', {
    promo_name: promoName,
    target_url: targetUrl,
    page: typeof window !== 'undefined' ? window.location.pathname : '',
  })
}

/**
 * Track when an event or news item is clicked for details
 */
export function trackArticleClick(type: 'event' | 'news', title: string, slug: string) {
  trackEvent('Article Click', {
    content_type: type,
    title,
    slug,
    page: typeof window !== 'undefined' ? window.location.pathname : '/news-events',
  })
}

/**
 * Track gallery user actions (category filter change or photo lightbox view)
 */
export function trackGalleryInteraction(action: 'filter' | 'lightbox_open', label: string) {
  trackEvent('Gallery Interaction', {
    action,
    label,
    page: typeof window !== 'undefined' ? window.location.pathname : '/gallery',
  })
}

/**
 * Track Christmas CTA and campaign events
 */
export function trackChristmasAction(action: string, details?: Record<string, AllowedValue>) {
  trackEvent('Christmas CTA Click', {
    action,
    campaign: 'Christmas 2026',
    page: typeof window !== 'undefined' ? window.location.pathname : '/christmas',
    ...details,
  })
}

/**
 * Track Christmas Video engagement (play, pause, ended, mute_toggle)
 */
export function trackChristmasVideo(action: 'play' | 'pause' | 'ended' | 'mute_toggle', details?: Record<string, AllowedValue>) {
  trackEvent('Christmas Video Interaction', {
    video: 'Santa at The Ship Inn',
    action,
    campaign: 'Christmas 2026',
    page: typeof window !== 'undefined' ? window.location.pathname : '/christmas',
    ...details,
  })
}

/**
 * Track 2027 Calendar CTA and /calendar page interactions
 */
export function trackCalendarAction(action: string, details?: Record<string, AllowedValue>) {
  trackEvent('Calendar Interaction', {
    action,
    page: typeof window !== 'undefined' ? window.location.pathname : '/calendar',
    ...details,
  })
}

/**
 * Track Guest Review portal submissions, filters, and Share Your Experience clicks
 */
export function trackReviewAction(action: string, details?: Record<string, AllowedValue>) {
  trackEvent('Guest Review Interaction', {
    action,
    page: typeof window !== 'undefined' ? window.location.pathname : '/reviews',
    ...details,
  })
}

/**
 * Track /preferences newsletter preference updates and unsubscribes
 */
export function trackPreferencesAction(
  action: 'update' | 'unsubscribe',
  details?: Record<string, AllowedValue>
) {
  trackEvent(
    action === 'unsubscribe' ? 'Newsletter Unsubscribe' : 'Newsletter Preferences Updated',
    {
      action,
      page: typeof window !== 'undefined' ? window.location.pathname : '/preferences',
      ...details,
    }
  )
}

/**
 * Track /watch branded email video player engagement and CTA clicks
 */
export function trackVideoWatch(action: string, details?: Record<string, AllowedValue>) {
  trackEvent('Watch Video Interaction', {
    action,
    page: typeof window !== 'undefined' ? window.location.pathname : '/watch',
    ...details,
  })
}

/**
 * Track Live POSH News & Events feed actions (filters, menu PDFs, CTAs, share links)
 */
export function trackPoshAction(action: string, details?: Record<string, AllowedValue>) {
  trackEvent('News & Events Interaction', {
    action,
    page: typeof window !== 'undefined' ? window.location.pathname : '/news-events',
    ...details,
  })
}

/**
 * Track Room Availability / Booking CTA clicks (ready for Q-Book Phase 2 switch)
 */
export function trackRoomBookingClick(location: string, roomName?: string, targetUrl?: string) {
  trackEvent('Room Availability Click', {
    location,
    room: roomName || 'any',
    target_url: targetUrl || '/contact',
    page: typeof window !== 'undefined' ? window.location.pathname : '/rooms',
  })
}

/**
 * Track Table Booking / Dining Enquiry CTA clicks (e.g. next to Menus)
 */
export function trackTableEnquiryClick(location: string, contextLabel?: string, targetUrl?: string) {
  trackEvent('Table Enquiry Click', {
    location,
    context: contextLabel || 'general_dining',
    target_url: targetUrl || '/contact',
    page: typeof window !== 'undefined' ? window.location.pathname : '/food-drink',
  })
}




