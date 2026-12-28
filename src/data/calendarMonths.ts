export interface CalendarWeeklyOffer {
  id: string
  badge: string
  title: string
  highlight?: string
  schedule: string
  description: string
  image: string
  icon: 'pint' | 'pie' | 'fish' | 'dining'
}

export interface CalendarFixture {
  round?: string
  dateLabel: string
  match: string
  kickOffUk: string
  note?: string
  isHighlight?: boolean
}

export interface CalendarComingSoonItem {
  id: string
  badge: string
  title: string
  description: string
  image: string
  ctaText?: string
  ctaHref?: string
}

export interface CalendarRoomsUpdate {
  eyebrow: string
  title: string
  description: string
  image: string
  highlights: string[]
  ctaText: string
  ctaHref: string
}

export interface CalendarKeyDate {
  dateLabel: string
  label: string
  type: 'bank-holiday' | 'seasonal'
}

export interface CalendarCtaLinks {
  primaryText: string
  primaryHref: string
  secondaryText: string
  secondaryHref: string
}

export interface CalendarMonthConfig {
  id: string
  monthLabel: string
  shortLabel: string
  year: number
  published: boolean
  cardImage: string
  heroImage: string
  heroAlt: string
  emailHeroImage: string
  eyebrow: string
  headline: string
  subheadline: string
  introNote?: string
  ctaLinks: CalendarCtaLinks
  barsSectionTitle: string
  barsSectionSubtitle: string
  weeklyOffers: CalendarWeeklyOffer[]
  fixturesLogo?: string
  fixturesSectionTitle?: string
  fixturesSectionSubtitle?: string
  fixtures: CalendarFixture[]
  allFixtures?: CalendarFixture[]
  comingSoonTitle: string
  comingSoon: CalendarComingSoonItem[]
  keyDates?: CalendarKeyDate[]
  roomsUpdate?: CalendarRoomsUpdate
}

export const DEFAULT_ACTIVE_CALENDAR_ID = '2027-01'

/**
 * Full 2027 England & Wales Bank Holidays & Seasonal Reference (for April–December expansion)
 */
export const UK_KEY_DATES_2027: Record<string, CalendarKeyDate[]> = {
  '2027-01': [{ dateLabel: 'Fri 1 Jan', label: 'New Year’s Day', type: 'bank-holiday' }],
  '2027-02': [
    { dateLabel: 'Sat 6 Feb', label: 'Lunar New Year', type: 'seasonal' },
    { dateLabel: 'Tue 9 Feb', label: 'Shrove Tuesday (Pancake Day)', type: 'seasonal' },
    { dateLabel: 'Sun 14 Feb', label: 'Valentine’s Day', type: 'seasonal' }
  ],
  '2027-03': [
    { dateLabel: 'Sun 7 Mar', label: 'Mothering Sunday', type: 'seasonal' },
    { dateLabel: 'Sat 20 Mar', label: 'Spring Equinox', type: 'seasonal' },
    { dateLabel: 'Fri 26 Mar', label: 'Good Friday', type: 'bank-holiday' },
    { dateLabel: 'Sun 28 Mar', label: 'Easter Sunday', type: 'seasonal' },
    { dateLabel: 'Mon 29 Mar', label: 'Easter Monday', type: 'bank-holiday' }
  ],
  '2027-04': [{ dateLabel: 'Fri 23 Apr', label: 'St George’s Day', type: 'seasonal' }],
  '2027-05': [
    { dateLabel: 'Mon 3 May', label: 'Early May Bank Holiday', type: 'bank-holiday' },
    { dateLabel: 'Mon 31 May', label: 'Spring Bank Holiday', type: 'bank-holiday' }
  ],
  '2027-06': [{ dateLabel: 'Mon 21 Jun', label: 'Summer Solstice', type: 'seasonal' }],
  '2027-07': [{ dateLabel: 'Fri 2 Jul', label: 'Tour de France Grand Départ (UK)', type: 'seasonal' }],
  '2027-08': [{ dateLabel: 'Mon 30 Aug', label: 'Summer Bank Holiday', type: 'bank-holiday' }],
  '2027-09': [{ dateLabel: 'Thu 23 Sep', label: 'Autumn Equinox', type: 'seasonal' }],
  '2027-10': [
    { dateLabel: 'Fri 29 Oct', label: 'Diwali (tentative)', type: 'seasonal' },
    { dateLabel: 'Sun 31 Oct', label: 'Halloween & Clocks Go Back', type: 'seasonal' }
  ],
  '2027-11': [{ dateLabel: 'Fri 5 Nov', label: 'Guy Fawkes Night', type: 'seasonal' }],
  '2027-12': [
    { dateLabel: 'Wed 22 Dec', label: 'Winter Solstice', type: 'seasonal' },
    { dateLabel: 'Mon 27 Dec', label: 'Christmas Day (Substitute)', type: 'bank-holiday' },
    { dateLabel: 'Tue 28 Dec', label: 'Boxing Day (Substitute)', type: 'bank-holiday' }
  ]
}

const JANUARY_HAPPY_HOUR: CalendarWeeklyOffer = {
  id: 'happy-hour',
  badge: 'Back by Popular Demand',
  title: 'Happy Hour',
  highlight: 'Pints for £3.80',
  schedule: 'Every day  •  3:00pm – 5:30pm  •  Finishing Sunday 31st January',
  description:
    'Shake off the winter chill with selected pints for £3.80 every day between 3:00pm and 5:30pm in our traditional saloon bar, finishing Sunday 31st January.',
  image: '/images/Ship_Inn_Interior_05.webp',
  icon: 'pint'
}

const SHARED_WEEKLY_OFFERS: CalendarWeeklyOffer[] = [
  {
    id: 'wednesday-pie',
    badge: 'All New for 2027',
    title: 'Wednesday Night — Pie & a Pint',
    highlight: 'Pie & a Pint (or a Glass of Wine)',
    schedule: 'Starting Wednesday 13th January 2027',
    description:
      'Proper homemade West Country pub pies paired with a pint of local ale or a glass of house wine every Wednesday evening.',
    image: '/images/calendar-2027/pie1.webp',
    icon: 'pie'
  },
  {
    id: 'friday-fish',
    badge: 'All New for 2027',
    title: 'Friday Night — Fish & Chips',
    highlight: 'Fish & Chips + Pint or Wine for £20',
    schedule: 'Starting Friday 8th January 2027',
    description:
      'Start the weekend by the harbour with crispy battered fish and chips plus a pint or a glass of wine for £20.',
    image: '/images/721626006_122132621229039461_4785115120299414845_n-gwNz.webp',
    icon: 'fish'
  }
]

const ENGLAND_SIX_NATIONS_2027: CalendarFixture[] = [
  {
    round: 'Round 1',
    dateLabel: 'Friday 5 February 2027',
    match: 'Ireland v England',
    kickOffUk: '8:10pm',
    isHighlight: true
  },
  {
    round: 'Round 2',
    dateLabel: 'Sunday 14 February 2027',
    match: 'England v France',
    kickOffUk: '3:10pm',
    isHighlight: true
  },
  {
    round: 'Round 3',
    dateLabel: 'Saturday 20 February 2027',
    match: 'England v Italy',
    kickOffUk: '4:40pm',
    isHighlight: true
  },
  {
    round: 'Round 4',
    dateLabel: 'Saturday 6 March 2027',
    match: 'Wales v England',
    kickOffUk: '4:40pm',
    isHighlight: true
  },
  {
    round: 'Round 5',
    dateLabel: 'Saturday 13 March 2027',
    match: 'England v Scotland',
    kickOffUk: '4:40pm',
    note: 'Super Saturday',
    isHighlight: true
  }
]

const FEBRUARY_ALL_SIX_NATIONS_2027: CalendarFixture[] = [
  { round: 'Round 1', dateLabel: 'Friday 5 February 2027', match: 'Ireland v England', kickOffUk: '8:10pm', isHighlight: true },
  { round: 'Round 1', dateLabel: 'Saturday 6 February 2027', match: 'Scotland v Italy', kickOffUk: '2:10pm' },
  { round: 'Round 1', dateLabel: 'Saturday 6 February 2027', match: 'France v Wales', kickOffUk: '4:40pm' },
  { round: 'Round 2', dateLabel: 'Saturday 13 February 2027', match: 'Italy v Ireland', kickOffUk: '2:10pm' },
  { round: 'Round 2', dateLabel: 'Saturday 13 February 2027', match: 'Wales v Scotland', kickOffUk: '4:40pm' },
  { round: 'Round 2', dateLabel: 'Sunday 14 February 2027', match: 'England v France', kickOffUk: '3:10pm', isHighlight: true },
  { round: 'Round 3', dateLabel: 'Saturday 20 February 2027', match: 'Ireland v Wales', kickOffUk: '2:10pm' },
  { round: 'Round 3', dateLabel: 'Saturday 20 February 2027', match: 'England v Italy', kickOffUk: '4:40pm', isHighlight: true },
  { round: 'Round 3', dateLabel: 'Sunday 21 February 2027', match: 'Scotland v France', kickOffUk: '3:10pm' }
]

const MARCH_ALL_SIX_NATIONS_2027: CalendarFixture[] = [
  { round: 'Round 4', dateLabel: 'Friday 5 March 2027', match: 'Scotland v Ireland', kickOffUk: '8:10pm' },
  { round: 'Round 4', dateLabel: 'Saturday 6 March 2027', match: 'Italy v France', kickOffUk: '2:10pm' },
  { round: 'Round 4', dateLabel: 'Saturday 6 March 2027', match: 'Wales v England', kickOffUk: '4:40pm', isHighlight: true },
  { round: 'Super Saturday', dateLabel: 'Saturday 13 March 2027', match: 'Italy v Wales', kickOffUk: '2:10pm', note: 'Super Saturday' },
  { round: 'Super Saturday', dateLabel: 'Saturday 13 March 2027', match: 'England v Scotland', kickOffUk: '4:40pm', note: 'Super Saturday', isHighlight: true },
  { round: 'Super Saturday', dateLabel: 'Saturday 13 March 2027', match: 'Ireland v France', kickOffUk: '8:10pm', note: 'Super Saturday' }
]

const SHARED_COMING_SOON: CalendarComingSoonItem[] = [
  {
    id: 'valentines-menu',
    badge: 'February 2027',
    title: 'Valentine’s Menu',
    description:
      'We are currently working on our Valentine’s menu — check back soon or call 01643 863288 to register your interest and reserve a cosy fireside table.',
    image: '/images/calendar-2027/valentines.webp',
    ctaText: 'Register Interest / Enquire',
    ctaHref: '/contact?type=restaurant-reservation&event=Valentine%27s+Menu+2027&source=calendar#contact-form'
  },
  {
    id: 'sloe-gin-night',
    badge: 'Date TBC',
    title: 'Sloe Gin Night',
    description:
      'A firm Porlock Weir favourite and always popular — bookings will be essential once the date is confirmed.',
    image: '/images/shipinn-216.webp',
    ctaText: 'Register Interest / Enquire',
    ctaHref: '/contact?type=event-enquiry&event=Sloe+Gin+Night&source=calendar#contact-form'
  }
]

const SHARED_ROOMS_UPDATE: CalendarRoomsUpdate = {
  eyebrow: 'IN THE ROOMS  •  SPRING 2027 UPDATE',
  title: 'Two New En-Suite Bedrooms & Online Booking for Easter',
  description:
    'In time for Easter, we hope to add another two en-suite bedrooms and introduce a brand-new online booking system so you can check live availability and book your Porlock Weir stay directly in seconds.',
  image: '/images/Ship_Inn_Bedroom 1_02.webp',
  highlights: [
    'Expanding from 3 to 5 en-suite guest rooms',
    'Call 01643 863288 in the meantime for direct room enquiries'
  ],
  ctaText: 'Explore Our Rooms',
  ctaHref: '/rooms'
}

export const CALENDAR_MONTHS: CalendarMonthConfig[] = [
  {
    id: '2027-01',
    monthLabel: 'January',
    shortLabel: 'January 2027',
    year: 2027,
    published: true,
    cardImage: '/images/calendar-2027/january.webp',
    heroImage: '/images/Ship_Inn_Exterior_06.webp',
    heroAlt: 'The Ship Inn at Porlock Weir Harbour',
    emailHeroImage: 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/january-hero.jpg',
    eyebrow: 'THE SHIP INN, PORLOCK WEIR  •  JANUARY 2027',
    headline: 'Happy 2027',
    subheadline: 'The Ship Inn is here to brighten up your New Year.',
    introNote:
      'Roaring log fires, daily Happy Hour (finishing Sunday 31st January), and our brand-new Wednesday Pie Night and Friday Fish & Chips evenings at Porlock Weir.',
    ctaLinks: {
      primaryText: 'Book a Table',
      primaryHref: '/contact?type=restaurant-reservation&source=calendar_2027_01#contact-form',
      secondaryText: 'What’s On This Week',
      secondaryHref: '#in-the-bars'
    },
    barsSectionTitle: 'In the Bars',
    barsSectionSubtitle: 'Warm fires, local Exmoor ales, and great-value evenings to start 2027.',
    weeklyOffers: [JANUARY_HAPPY_HOUR, ...SHARED_WEEKLY_OFFERS],
    fixtures: [],
    comingSoonTitle: 'Coming Soon: Dates for the Diary',
    comingSoon: SHARED_COMING_SOON,
    keyDates: UK_KEY_DATES_2027['2027-01'],
    roomsUpdate: SHARED_ROOMS_UPDATE
  },
  {
    id: '2027-02',
    monthLabel: 'February',
    shortLabel: 'February 2027',
    year: 2027,
    published: true,
    cardImage: '/images/calendar-2027/february.webp',
    heroImage: '/images/Ship_Inn_Exterior_03.webp',
    heroAlt: 'The Ship Inn Thatched Frontage at Porlock Weir',
    emailHeroImage: 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/february-hero.jpg',
    eyebrow: 'THE SHIP INN, PORLOCK WEIR  •  FEBRUARY 2027',
    headline: 'February by the Hearth',
    subheadline: 'Six Nations Rugby live in the bars, midweek specials, and Valentine’s dining by the sea.',
    introNote:
      'Three huge England Six Nations matches, roaring hearth fires, and our upcoming Valentine’s menu at Porlock Weir.',
    ctaLinks: {
      primaryText: 'Book a Table',
      primaryHref: '/contact?type=restaurant-reservation&source=calendar_2027_02#contact-form',
      secondaryText: 'See February Offers',
      secondaryHref: '#in-the-bars'
    },
    barsSectionTitle: 'In the Bars This February',
    barsSectionSubtitle: 'Wednesday Pie Night and Friday Fish & Chips for £20 by the roaring hearth.',
    weeklyOffers: SHARED_WEEKLY_OFFERS,
    fixturesLogo: '/images/calendar-2027/six-nations-logo.webp',
    fixturesSectionTitle: 'February Six Nations Fixtures — Live in the Bars',
    fixturesSectionSubtitle:
      'All three of England’s February Six Nations matches shown live in the bars (UK time / GMT).',
    fixtures: ENGLAND_SIX_NATIONS_2027.slice(0, 3),
    allFixtures: FEBRUARY_ALL_SIX_NATIONS_2027,
    comingSoonTitle: 'Dates for Your February Diary',
    comingSoon: SHARED_COMING_SOON,
    keyDates: UK_KEY_DATES_2027['2027-02'],
    roomsUpdate: SHARED_ROOMS_UPDATE
  },
  {
    id: '2027-03',
    monthLabel: 'March',
    shortLabel: 'March 2027',
    year: 2027,
    published: true,
    cardImage: '/images/calendar-2027/march.webp',
    heroImage: '/images/Porlock_Beach.webp',
    heroAlt: 'Porlock Weir Harbour in Spring',
    emailHeroImage: 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/march-hero.jpg',
    eyebrow: 'THE SHIP INN, PORLOCK WEIR  •  MARCH 2027',
    headline: 'March & Super Saturday',
    subheadline: 'Spring coastal walks, Six Nations climax in the bars, and Easter room news.',
    introNote:
      'Catch Wales v England and Super Saturday’s England v Scotland clash live at The Ship Inn as spring arrives in Porlock Weir.',
    ctaLinks: {
      primaryText: 'Book a Table',
      primaryHref: '/contact?type=restaurant-reservation&source=calendar_2027_03#contact-form',
      secondaryText: 'See March Offers',
      secondaryHref: '#in-the-bars'
    },
    barsSectionTitle: 'In the Bars This March',
    barsSectionSubtitle: 'Wednesday Pie & Pint and Friday Fish & Chips for £20 beside Porlock Weir Harbour.',
    weeklyOffers: SHARED_WEEKLY_OFFERS,
    fixturesLogo: '/images/calendar-2027/six-nations-logo.webp',
    fixturesSectionTitle: 'March Six Nations Fixtures — Live in the Bars',
    fixturesSectionSubtitle:
      'Wales v England and Super Saturday live in the bars at The Ship Inn (UK time / GMT).',
    fixtures: ENGLAND_SIX_NATIONS_2027.slice(3),
    allFixtures: MARCH_ALL_SIX_NATIONS_2027,
    comingSoonTitle: 'Spring Dates for the Diary',
    comingSoon: [
      {
        id: 'mothers-day-2027',
        badge: 'Sunday 7 March 2027',
        title: 'Mother’s Day Sunday Lunch',
        description:
          'Treat Mum to a traditional West Country Sunday Roast beside Porlock Weir Harbour on Sunday 7 March 2027. Early booking recommended.',
        image: '/images/shipinn-207.webp',
        ctaText: 'Reserve a Table',
        ctaHref: '/contact?type=restaurant-reservation&event=Mother%27s+Day+Sunday+Lunch+(7+March+2027)&source=calendar#contact-form'
      },
      {
        id: 'easter-sunday-2027',
        badge: 'Sunday 28 March 2027',
        title: 'Easter Sunday at The Ship Inn',
        description:
          'Celebrate Easter Weekend (26–29 March 2027) by the harbour with seasonal menus, roaring fires, Exmoor ales, and coastal walks.',
        image: '/images/Ship_Inn_Exterior_06.webp',
        ctaText: 'Book Your Easter Table',
        ctaHref: '/contact?type=restaurant-reservation&event=Easter+Sunday+(28+March+2027)&source=calendar#contact-form'
      }
    ],
    keyDates: UK_KEY_DATES_2027['2027-03'],
    roomsUpdate: SHARED_ROOMS_UPDATE
  }
]

export function getPublishedCalendarMonths(): CalendarMonthConfig[] {
  return CALENDAR_MONTHS.filter((m) => m.published)
}

export function getCalendarMonthById(id?: string | null): CalendarMonthConfig {
  if (id) {
    const found = CALENDAR_MONTHS.find((m) => m.id === id && m.published)
    if (found) return found
  }
  return getDefaultActiveCalendarMonth()
}

export function getDefaultActiveCalendarMonth(): CalendarMonthConfig {
  const now = new Date()
  const currentId = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const liveMatch = CALENDAR_MONTHS.find((m) => m.id === currentId && m.published)
  if (liveMatch) return liveMatch

  const fallback = CALENDAR_MONTHS.find((m) => m.id === DEFAULT_ACTIVE_CALENDAR_ID && m.published)
  return fallback || CALENDAR_MONTHS[0]
}
