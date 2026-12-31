'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import NewsletterSignup from '@/components/NewsletterSignup'
import type { CalendarMonthConfig } from '@/data/calendarMonths'
import { trackCalendarAction } from '@/lib/analytics'

interface CalendarPageClientProps {
  months: CalendarMonthConfig[]
  initialMonthId: string
}

export default function CalendarPageClient({ months, initialMonthId }: CalendarPageClientProps) {
  const [activeId, setActiveId] = useState(initialMonthId)
  const [showAllFixtures, setShowAllFixtures] = useState(false)

  const activeMonth =
    months.find((m) => m.id === activeId && m.published) ||
    months.find((m) => m.published) ||
    months[0]

  const handleSelectMonth = (month: CalendarMonthConfig) => {
    if (!month.published) return
    setActiveId(month.id)
    setShowAllFixtures(false)
    trackCalendarAction('Month Switch', {
      month_id: month.id,
      month_label: `${month.monthLabel} ${month.year}`,
    })
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('month', month.id)
      window.history.replaceState({}, '', url.toString())
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Hero Section (Real photo of The Ship Inn — no fireworks graphic) */}
      <section className="relative min-h-[380px] sm:min-h-[440px] flex items-center justify-center overflow-hidden bg-[#0a192f]">
        <img
          src={activeMonth.heroImage}
          alt={activeMonth.heroAlt}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/35 to-black/55" />

        <div className="relative z-10 max-w-4xl mx-auto text-center px-4 sm:px-6 py-16 sm:py-20 text-white">
          <span className="inline-block bg-amber-400/20 text-amber-200 font-sans font-semibold text-xs uppercase tracking-[0.18em] px-4 py-1.5 rounded-full mb-4 border border-amber-400/40 backdrop-blur-xs">
            {activeMonth.eyebrow}
          </span>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl text-white mb-4 leading-tight drop-shadow-md">
            {activeMonth.headline}
          </h1>
          <p className="text-lg sm:text-xl text-slate-100 max-w-2xl mx-auto leading-relaxed mb-8 drop-shadow-sm">
            {activeMonth.subheadline}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href={activeMonth.ctaLinks.primaryHref}
              onClick={() =>
                trackCalendarAction('Hero Primary CTA Click', {
                  month_id: activeMonth.id,
                  label: activeMonth.ctaLinks.primaryText,
                  target_url: activeMonth.ctaLinks.primaryHref,
                })
              }
              className="w-full sm:w-auto bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 font-semibold px-8 py-3.5 rounded-full text-base shadow-xl transition"
            >
              {activeMonth.ctaLinks.primaryText}
            </Link>
            <a
              href={activeMonth.ctaLinks.secondaryHref}
              onClick={() =>
                trackCalendarAction('Hero Secondary CTA Click', {
                  month_id: activeMonth.id,
                  label: activeMonth.ctaLinks.secondaryText,
                  target_url: activeMonth.ctaLinks.secondaryHref,
                })
              }
              className="w-full sm:w-auto bg-white/15 hover:bg-white/25 text-white border-2 border-white/60 hover:border-white backdrop-blur-md font-semibold px-8 py-3.5 rounded-full text-base transition"
            >
              {activeMonth.ctaLinks.secondaryText}
            </a>
          </div>
        </div>
      </section>

      {/* Swappable Monthly Calendar Card Strip */}
      <section className="bg-white border-b border-slate-200 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">2027 Monthly Calendar</p>
              <h2 className="text-2xl sm:text-3xl text-slate-900 mt-0.5">
                {activeMonth.monthLabel} {activeMonth.year}
              </h2>
            </div>
            <p className="text-sm text-slate-500 max-w-md">
              Tap a month below to explore weekly bar specials, Six Nations Rugby fixtures, and upcoming dates at Porlock Weir.
            </p>
          </div>

          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-stretch gap-2 sm:gap-4">
            {months.map((m) => {
              const isActive = m.id === activeMonth.id
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={!m.published}
                  onClick={() => handleSelectMonth(m)}
                  className={`group flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-3.5 px-2 py-2.5 sm:px-3.5 sm:py-2.5 rounded-2xl border-2 text-center sm:text-left transition ${
                    isActive
                      ? 'bg-[#0a192f] border-amber-500 text-white shadow-md cursor-pointer'
                      : m.published
                      ? 'bg-slate-50 border-slate-200 hover:border-ship-blue-500 text-slate-800 cursor-pointer'
                      : 'bg-slate-50/70 border-slate-200/80 text-slate-400 opacity-75 cursor-not-allowed'
                  }`}
                >
                  <img
                    src={m.cardImage}
                    alt={`${m.shortLabel} calendar card`}
                    className="w-11 h-14 sm:w-12 sm:h-16 object-contain rounded-md shrink-0 drop-shadow-xs"
                  />
                  <div className="sm:pr-2 min-w-0">
                    <span
                      className={`inline-block text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full mb-1 ${
                        isActive
                          ? 'bg-amber-400/20 text-amber-300'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      <span className="sm:hidden">{isActive ? 'Viewing' : 'View'}</span>
                      <span className="hidden sm:inline">{isActive ? 'Viewing Now' : 'View Month'}</span>
                    </span>
                    <div className={`text-xs sm:text-sm font-semibold leading-tight ${isActive ? 'text-white' : 'text-slate-900'}`}>
                      {m.monthLabel}
                    </div>
                    <div className={`text-[11px] sm:text-xs ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>{m.year}</div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Key UK Dates & Bank Holidays Strip for Active Month */}
          {activeMonth.keyDates && activeMonth.keyDates.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">
                Key {activeMonth.monthLabel} Dates:
              </span>
              {activeMonth.keyDates.map((kd, i) => (
                <span
                  key={`${kd.dateLabel}-${i}`}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full border ${
                    kd.type === 'bank-holiday'
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <strong className="font-semibold">{kd.dateLabel}</strong>
                  <span>{kd.label}</span>
                  {kd.type === 'bank-holiday' && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                      Bank Holiday
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Main Content Sections */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16">
        {/* 1. In the Bars (3-Column Responsive Card Grid with Real Photos) */}
        {activeMonth.weeklyOffers.length > 0 && (
          <section id="in-the-bars" className="scroll-mt-24">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-xs font-semibold uppercase tracking-widest text-amber-700">
                Weekly Bar Specials
              </span>
              <h2 className="text-3xl sm:text-4xl text-slate-900 mt-1 mb-3">{activeMonth.barsSectionTitle}</h2>
              <p className="text-base text-slate-600">{activeMonth.barsSectionSubtitle}</p>
            </div>

            <div
              className={`grid grid-cols-1 gap-6 ${
                activeMonth.weeklyOffers.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'
              }`}
            >
              {activeMonth.weeklyOffers.map((offer) => (
                <div
                  key={offer.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition flex flex-col"
                >
                  <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                    <img
                      src={offer.image}
                      alt={offer.title}
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                    <span className="absolute top-3 left-3 text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-[#0a192f]/90 text-amber-300 border border-amber-400/50 shadow">
                      {offer.badge}
                    </span>
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900 mb-1.5">{offer.title}</h3>
                      {offer.highlight && (
                        <p className="text-base font-semibold text-ship-blue-700 mb-2">{offer.highlight}</p>
                      )}
                      <p className="text-sm text-slate-600 leading-relaxed mb-4">{offer.description}</p>
                    </div>

                    <div className="pt-3.5 border-t border-slate-100 text-xs font-medium text-slate-700">
                      {offer.schedule}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 2. Six Nations Rugby 2027 (Live in the Bars — Official Logo, England Fixtures Only) */}
        {activeMonth.fixtures.length > 0 && (
          <section id="six-nations" className="scroll-mt-24">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="bg-[#0a192f] px-6 sm:px-8 py-7 text-white border-b-4 border-amber-500">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    {activeMonth.fixturesLogo && (
                      <img
                        src={activeMonth.fixturesLogo}
                        alt="Guinness Six Nations"
                        className="h-12 sm:h-14 w-auto object-contain self-start sm:self-center shrink-0"
                      />
                    )}
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-widest text-amber-300">
                        Live Sport on Screen
                      </span>
                      <h2 className="text-2xl sm:text-3xl text-white mt-0.5">
                        {activeMonth.fixturesSectionTitle}
                      </h2>
                    </div>
                  </div>
                  <span className="text-xs font-semibold uppercase tracking-wider bg-white/10 border border-white/20 text-amber-200 px-3.5 py-1.5 rounded-full self-start sm:self-center shrink-0">
                    All Kick-Offs UK Time (GMT)
                  </span>
                </div>
                {activeMonth.fixturesSectionSubtitle && (
                  <p className="text-sm sm:text-base text-slate-300 mt-3 max-w-3xl">
                    {activeMonth.fixturesSectionSubtitle}
                  </p>
                )}
              </div>

              <div className="p-6 sm:p-8">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                        <th className="py-3 pr-4 font-semibold">Date</th>
                        <th className="py-3 px-4 font-semibold">Fixture</th>
                        <th className="py-3 pl-4 font-semibold text-right">Kick-Off (UK)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm sm:text-base">
                      {activeMonth.fixtures.map((fix, idx) => (
                        <tr key={`${fix.dateLabel}-${idx}`} className="hover:bg-slate-50/80 transition">
                          <td className="py-3.5 pr-4 text-slate-700 whitespace-nowrap">
                            {fix.dateLabel}
                            {fix.note && (
                              <span className="ml-2 inline-block text-[11px] font-semibold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                                {fix.note}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-900">{fix.match}</td>
                          <td className="py-3.5 pl-4 text-right font-semibold text-ship-blue-700 whitespace-nowrap">
                            {fix.kickOffUk}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Expandable Full Fixtures List for February & March */}
                {activeMonth.allFixtures && activeMonth.allFixtures.length > 0 && (
                  <div className="mt-6 pt-5 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        const nextState = !showAllFixtures
                        setShowAllFixtures(nextState)
                        trackCalendarAction('Six Nations Full Schedule Toggle', {
                          month_id: activeMonth.id,
                          expanded: nextState,
                        })
                      }}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-ship-blue-700 hover:text-amber-700 transition cursor-pointer"
                    >
                      <span>
                        {showAllFixtures
                          ? `Hide full ${activeMonth.monthLabel} Six Nations match list`
                          : 'Click here for the full list of all matches we are showing →'}
                      </span>
                    </button>

                    {showAllFixtures && (
                      <div className="mt-5 rounded-2xl bg-slate-50 border border-slate-200 p-4 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                          <h3 className="text-base font-semibold text-slate-900">
                            Full {activeMonth.monthLabel} Six Nations 2027 Schedule — Live in the Bars
                          </h3>
                          <span className="text-xs text-slate-500">All kick-offs UK time (GMT)</span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-sm">
                            <thead>
                              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                                <th className="py-2 pr-3 font-semibold">Round</th>
                                <th className="py-2 px-3 font-semibold">Date</th>
                                <th className="py-2 px-3 font-semibold">Match</th>
                                <th className="py-2 pl-3 font-semibold text-right">Kick-Off</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70">
                              {activeMonth.allFixtures.map((m, i) => (
                                <tr key={`${m.match}-${i}`} className={m.isHighlight ? 'bg-amber-50/70' : ''}>
                                  <td className="py-2.5 pr-3 text-xs font-medium text-slate-500 whitespace-nowrap">
                                    {m.round}
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{m.dateLabel}</td>
                                  <td className="py-2.5 px-3 font-semibold text-slate-900">{m.match}</td>
                                  <td className="py-2.5 pl-3 text-right font-semibold text-ship-blue-700 whitespace-nowrap">
                                    {m.kickOffUk}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* 3. Coming Soon: Dates for the Diary (2-Column Split Panel with Photos) */}
        {activeMonth.comingSoon.length > 0 && (
          <section id="coming-soon">
            <div className="text-center max-w-2xl mx-auto mb-8">
              <span className="text-xs font-semibold uppercase tracking-widest text-amber-700">
                Save the Date
              </span>
              <h2 className="text-3xl sm:text-4xl text-slate-900 mt-1">{activeMonth.comingSoonTitle}</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {activeMonth.comingSoon.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col"
                >
                  <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 text-xs font-semibold uppercase tracking-wider bg-[#0a192f]/90 text-amber-300 border border-amber-400/50 px-3 py-1 rounded-full">
                      {item.badge}
                    </span>
                  </div>
                  <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-xl font-semibold text-slate-900 mb-2">{item.title}</h3>
                      <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-5">{item.description}</p>
                    </div>
                    {item.ctaText && item.ctaHref && (
                      <div>
                        <Link
                          href={item.ctaHref}
                          onClick={() =>
                            trackCalendarAction('Coming Soon CTA Click', {
                              month_id: activeMonth.id,
                              title: item.title,
                              target_url: item.ctaHref,
                            })
                          }
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ship-blue-700 hover:text-amber-700 transition"
                        >
                          <span>{item.ctaText} →</span>
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4. In the Rooms (Spring 2027 Update with Refurbished Room Photo) */}
        {activeMonth.roomsUpdate && (
          <section id="in-the-rooms">
            <div className="bg-[#0a192f] text-white rounded-3xl overflow-hidden border-2 border-amber-500/60 shadow-lg">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-5 relative min-h-[240px]">
                  <img
                    src={activeMonth.roomsUpdate.image}
                    alt={activeMonth.roomsUpdate.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="lg:col-span-7 p-7 sm:p-10 space-y-4 flex flex-col justify-center">
                  <span className="inline-block text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
                    {activeMonth.roomsUpdate.eyebrow}
                  </span>
                  <h2 className="text-3xl sm:text-4xl text-white leading-snug">
                    {activeMonth.roomsUpdate.title}
                  </h2>
                  <p className="text-base text-slate-200 leading-relaxed">
                    {activeMonth.roomsUpdate.description}
                  </p>
                  <ul className="space-y-2 pt-1 text-sm text-slate-200">
                    {activeMonth.roomsUpdate.highlights.map((hl, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="text-amber-400 font-bold">✓</span>
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-3">
                    <Link
                      href={activeMonth.roomsUpdate.ctaHref}
                      onClick={() =>
                        trackCalendarAction('Rooms Update CTA Click', {
                          month_id: activeMonth.id,
                          label: activeMonth.roomsUpdate?.ctaText,
                          target_url: activeMonth.roomsUpdate?.ctaHref,
                        })
                      }
                      className="inline-block bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 font-semibold px-7 py-3.5 rounded-full text-base shadow-lg transition"
                    >
                      {activeMonth.roomsUpdate.ctaText} →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Newsletter Signup at Bottom */}
      <NewsletterSignup />
    </div>
  )
}
