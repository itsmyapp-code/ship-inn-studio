import type { Metadata } from 'next'
import { CALENDAR_MONTHS, getCalendarMonthById } from '@/data/calendarMonths'
import CalendarPageClient from './CalendarPageClient'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '2027 Calendar & Monthly What’s On | The Ship Inn, Porlock Weir',
  description:
    'Discover weekly bar specials, Six Nations Rugby 2027 live in the bars, seasonal dining dates, and room updates at The Ship Inn, Porlock Weir.'
}

export default async function CalendarPage({
  searchParams
}: {
  searchParams?: Promise<{ month?: string }>
}) {
  const params = searchParams ? await searchParams : {}
  const activeMonth = getCalendarMonthById(params.month)

  return <CalendarPageClient months={CALENDAR_MONTHS} initialMonthId={activeMonth.id} />
}
