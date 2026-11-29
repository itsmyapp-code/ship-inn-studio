import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export interface MusicTrack {
  id: string
  title: string
  artist: string
  mood: string
  duration: number
  audioUrl: string
  source: 'incompetech' | 'starter'
  license?: string
}

interface IncompetechPiece {
  title?: string
  filename?: string
  length?: string
  instruments?: string
  description?: string
  feel?: string
}

// Curated favourites pinned to the top for each mood (all 100% clean instrumental, CC-BY 4.0)
const FEATURED_TITLES: Record<string, string[]> = {
  all: [
    'Carefree',
    'Bossa Antigua',
    'Lobby Time',
    'Airport Lounge',
    'Morning',
    'Evening',
    'Clean Soul',
    'Easy Lemon',
    'Wallpaper',
    'Kool Kats',
    'Vibe Ace',
    'Fretless',
    'Bassa Island Game Loop',
    'Acid Trumpet',
    'Porch Swing Days - slower',
  ],
  upbeat: [
    'Carefree',
    'Easy Lemon',
    'Wallpaper',
    'Life of Riley',
    'Sunny',
    'Cloud Dancer',
    'Happy Boy Theme',
    'Ukulele',
    'Silly Fun',
    'Bassa Island Game Loop',
    'Wholesome',
    'Brightly Fancy',
  ],
  chill: [
    'Airport Lounge',
    'Lobby Time',
    'Clean Soul',
    'Morning',
    'Evening',
    'Porch Swing Days - slower',
    'Vibing Over Venus',
    'Fretless',
    'Touching Moments Two - Higher',
    'Relaxing Piano Music',
    'Dreamy Flashback',
    'Floating Cities',
  ],
  corporate: [
    'Bossa Antigua',
    'Lobby Time',
    'Fretless',
    'Kool Kats',
    'Vibe Ace',
    'Acid Trumpet',
    'Clean Soul',
    'Mining by Moonlight',
    'George Street Shuffle',
    'Funkorama',
    'Smooth Lovin',
    'Shades of Spring',
  ],
  energetic: [
    'Funkorama',
    'Kool Kats',
    'George Street Shuffle',
    'Cloud Dancer',
    'Wallpaper',
    'C Funk',
    'Disco Medusae',
    'Funk Game Loop',
    'Neon Laser Horizon',
    'Take a Chance',
    'Voxel Revolution',
    'Cheery Monday',
  ],
  cinematic: [
    'Wholesome',
    'Touching Moments Two - Higher',
    'Sovereign',
    'Inspiring',
    'Equatorial Complex',
    'Achaidh Cheide',
    'Celtic Impulse',
    'Suonatore di Liuto',
    'Master of the Feast',
    'Folk Round',
    'Pippin the Hunchback',
    'Teller of the Tales',
  ],
}

const HARSH_FEELS = /\b(dark|eerie|unnerving|aggressive|suspenseful|horror|scary|creepy|intense)\b/i

const MOOD_PATTERNS: Record<string, RegExp> = {
  upbeat: /\b(bright|uplifting|bouncy|cheerful|happy|sunny|ukulele|wholesome|playful)\b/i,
  chill: /\b(calming|relaxed|lounge|ambient|soft|gentle|piano|mellow|acoustic|smooth)\b/i,
  corporate: /\b(bossa|jazz|lounge|smooth|grooving|clean|light|acoustic|guitar|piano)\b/i,
  energetic: /\b(funk|disco|dance|bouncy|driving|groovy|upbeat|fast)\b/i,
  cinematic: /\b(epic|orchestral|inspiring|celtic|folk|acoustic|sweeping|medieval|tavern)\b/i,
}

const STARTER_TRACKS: MusicTrack[] = [
  {
    id: 'starter-upbeat-tech',
    title: 'Upbeat Harbour Groove',
    artist: 'SoundHelix (Royalty-Free)',
    mood: 'upbeat',
    duration: 372,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    source: 'starter',
    license: 'Free Commercial / Demo Use',
  },
  {
    id: 'starter-modern-launch',
    title: 'Warm Evening Acoustic',
    artist: 'SoundHelix (Royalty-Free)',
    mood: 'corporate',
    duration: 425,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    source: 'starter',
    license: 'Free Commercial / Demo Use',
  },
  {
    id: 'starter-chill-lofi',
    title: 'Chill Fireside Pulse',
    artist: 'SoundHelix (Royalty-Free)',
    mood: 'chill',
    duration: 344,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    source: 'starter',
    license: 'Free Commercial / Demo Use',
  },
  {
    id: 'starter-energetic-pop',
    title: 'Energetic Live Night',
    artist: 'SoundHelix (Royalty-Free)',
    mood: 'energetic',
    duration: 302,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
    source: 'starter',
    license: 'Free Commercial / Demo Use',
  },
  {
    id: 'starter-cinematic-rise',
    title: 'Cinematic Exmoor Horizon',
    artist: 'SoundHelix (Royalty-Free)',
    mood: 'cinematic',
    duration: 353,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
    source: 'starter',
    license: 'Free Commercial / Demo Use',
  },
]

function parseDuration(len?: string): number {
  if (!len) return 150
  const parts = len.split(':').map((n) => parseInt(n, 10))
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2]
  }
  if (parts.length === 2 && parts.every((n) => !Number.isNaN(n))) {
    return parts[0] * 60 + parts[1]
  }
  return 150
}

let cachedCatalog: { pieces: IncompetechPiece[]; fetchedAt: number } | null = null
const CATALOG_TTL_MS = 1000 * 60 * 60 * 12 // 12 hours in-memory cache

async function getIncompetechCatalog(): Promise<IncompetechPiece[]> {
  if (cachedCatalog && Date.now() - cachedCatalog.fetchedAt < CATALOG_TTL_MS) {
    return cachedCatalog.pieces
  }

  const res = await fetch('https://incompetech.com/music/royalty-free/pieces.json', {
    next: { revalidate: 86400 },
  })
  if (!res.ok) return cachedCatalog?.pieces || []

  const data = await res.json()
  if (!Array.isArray(data)) return cachedCatalog?.pieces || []

  const valid = data.filter(
    (p: IncompetechPiece) => p?.title && p?.filename && p.filename.toLowerCase().endsWith('.mp3')
  )
  cachedCatalog = { pieces: valid, fetchedAt: Date.now() }
  return valid
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const query = (searchParams.get('q') || '').trim()
  const mood = (searchParams.get('mood') || 'all').trim().toLowerCase()

  try {
    const pieces = await getIncompetechCatalog()

    if (pieces.length > 0) {
      const q = query.toLowerCase()
      const userWantsDark = HARSH_FEELS.test(q)
      const moodKey = FEATURED_TITLES[mood] ? mood : 'all'
      const featuredOrder = FEATURED_TITLES[moodKey] || FEATURED_TITLES.all
      const moodRegex = MOOD_PATTERNS[moodKey]

      // 1. Filter out harsh/horror/dark tracks unless explicitly searched for
      let pool = userWantsDark
        ? pieces
        : pieces.filter((p) => !HARSH_FEELS.test(`${p.feel || ''} ${p.title || ''}`))

      // 2. Apply keyword search if provided
      if (q) {
        const terms = q.split(/\s+/).filter(Boolean)
        pool = pool.filter((p) => {
          const hay = `${p.title || ''} ${p.feel || ''} ${p.instruments || ''} ${p.description || ''}`.toLowerCase()
          return terms.every((term) => hay.includes(term))
        })
      } else if (moodKey !== 'all' && moodRegex) {
        // 3. Apply mood filter when browsing by mood tab
        const featuredSet = new Set(featuredOrder.map((t) => t.toLowerCase()))
        pool = pool.filter((p) => {
          if (featuredSet.has((p.title || '').toLowerCase())) return true
          const hay = `${p.title || ''} ${p.feel || ''} ${p.instruments || ''} ${p.description || ''}`
          return moodRegex.test(hay)
        })
      }

      // 4. Sort: curated favourites first, then pleasant instrumental tracks with ideal length (1–5 min)
      const featuredIndex = new Map(featuredOrder.map((t, idx) => [t.toLowerCase(), idx]))

      const scored = pool.map((p) => {
        const titleLower = (p.title || '').toLowerCase()
        const featIdx = featuredIndex.has(titleLower) ? featuredIndex.get(titleLower)! : 999
        const dur = parseDuration(p.length)
        const idealDurBonus = dur >= 45 && dur <= 300 ? 0 : 10
        const titleMatchBonus = q && titleLower.includes(q) ? -50 : 0
        return { p, score: featIdx + idealDurBonus + titleMatchBonus }
      })

      scored.sort((a, b) => a.score - b.score)

      const tracks: MusicTrack[] = scored.slice(0, 20).map(({ p }) => {
        const primaryFeel = (p.feel || '').split(',')[0]?.trim().toLowerCase()
        const moodLabel = moodKey !== 'all' ? moodKey : primaryFeel || 'instrumental'
        return {
          id: `incompetech-${(p.filename || p.title || '').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase()}`,
          title: p.title || 'Untitled Instrumental',
          artist: `Kevin MacLeod • ${(p.instruments || 'Instrumental').split(',').slice(0, 2).join(', ')}`,
          mood: moodLabel,
          duration: parseDuration(p.length),
          audioUrl: `/api/studio-music/stream?f=${encodeURIComponent(p.filename!)}`,
          source: 'incompetech',
          license: 'CC BY 4.0 (Incompetech / Kevin MacLeod)',
        }
      })

      if (tracks.length > 0) {
        return NextResponse.json({
          success: true,
          provider: 'incompetech',
          jamendoEnabled: true,
          tracks,
        })
      }
    }
  } catch (err) {
    console.warn('[studio-music] Incompetech catalog fallback:', err)
  }

  // Fallback starter pack
  let filtered = STARTER_TRACKS
  if (mood && mood !== 'all') {
    const byMood = filtered.filter((t) => t.mood === mood)
    if (byMood.length > 0) filtered = byMood
  }
  if (query) {
    const q = query.toLowerCase()
    const byQuery = filtered.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.mood.toLowerCase().includes(q)
    )
    if (byQuery.length > 0) filtered = byQuery
  }

  return NextResponse.json({
    success: true,
    provider: 'starter',
    jamendoEnabled: false,
    tracks: filtered,
  })
}
