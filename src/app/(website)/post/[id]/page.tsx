import type { Metadata } from 'next'
import { list } from '@vercel/blob'
import fs from 'fs'
import path from 'path'
import PostRedirectClient from './PostRedirectClient'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

const DEFAULT_TITLE = 'News & Events | The Ship Inn Porlock Weir'
const DEFAULT_DESC = 'Discover live music, Sunday roasts, seasonal menus, and harbour updates at The Ship Inn, Porlock Weir.'
const DEFAULT_IMAGE = 'https://www.theshipinnporlockweir.co.uk/images/Ship%20-new-thatch.webp'

function getBlobToken(): string | undefined {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN
  const blobKeys = Object.keys(process.env).filter(
    (k) => k.toUpperCase().includes('BLOB') || k.toUpperCase().includes('STORAGE')
  )
  const tokenKey = blobKeys.find((k) => k.includes('TOKEN') || k.includes('READ_WRITE'))
  return tokenKey ? process.env[tokenKey] : undefined
}

async function getPostById(postId: string): Promise<any | null> {
  const token = getBlobToken()
  if (token) {
    try {
      const { blobs } = await list({ prefix: 'posh-feed.json', token })
      const feedBlob = blobs.find((b) => b.pathname === 'posh-feed.json')
      if (feedBlob && feedBlob.url) {
        const res = await fetch(`${feedBlob.url}?t=${Date.now()}`, { cache: 'no-store' })
        if (res.ok) {
          const items = await res.json()
          if (Array.isArray(items)) {
            const found = items.find((i: any) => i.id === postId)
            if (found) return found
          }
        }
      }
    } catch (e) {
      console.warn('Share metadata: blob read error:', e)
    }
  }

  try {
    const dataFile = path.join(process.cwd(), 'content', 'demo-posh-items.json')
    if (fs.existsSync(dataFile)) {
      const items = JSON.parse(fs.readFileSync(dataFile, 'utf-8'))
      if (Array.isArray(items)) {
        const found = items.find((i: any) => i.id === postId)
        if (found) return found
      }
    }
  } catch (err) {
    console.warn('Share metadata: local read error:', err)
  }

  return null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const post = await getPostById(id)

  if (!post) {
    return {
      title: DEFAULT_TITLE,
      description: DEFAULT_DESC,
      openGraph: {
        title: DEFAULT_TITLE,
        description: DEFAULT_DESC,
        url: `https://www.theshipinnporlockweir.co.uk/post/${id}`,
        siteName: 'The Ship Inn Porlock Weir',
        images: [{ url: DEFAULT_IMAGE, alt: 'The Ship Inn Porlock Weir' }],
        type: 'website'
      }
    }
  }

  const isVideoReel = Boolean(post.videoUrl)
  const isMultiPhoto = !isVideoReel && Array.isArray(post.coverImages) && post.coverImages.length > 1
  const overlayVersion = post.overlayText ? `&ov=${encodeURIComponent(post.overlayStyle || 'brand')}` : ''

  let imageUrl = isVideoReel
    ? `https://www.theshipinnporlockweir.co.uk/api/demo-posh/image?id=${post.id}&v=play2${overlayVersion}`
    : isMultiPhoto
      ? `https://www.theshipinnporlockweir.co.uk/api/demo-posh/image?id=${post.id}&v=collage${post.coverImages.length}`
      : post.coverImage || DEFAULT_IMAGE

  if (imageUrl.startsWith('data:image') || imageUrl.toLowerCase().includes('.webp')) {
    imageUrl = `https://www.theshipinnporlockweir.co.uk/api/demo-posh/image?id=${post.id}`
  } else if (imageUrl.startsWith('/')) {
    imageUrl = `https://www.theshipinnporlockweir.co.uk${encodeURI(imageUrl)}`
  }

  const title = `${post.title} | The Ship Inn Porlock Weir`
  const description = post.excerpt || DEFAULT_DESC

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `https://www.theshipinnporlockweir.co.uk/post/${post.id}`,
      siteName: 'The Ship Inn Porlock Weir',
      images: [
        {
          url: imageUrl,
          secureUrl: imageUrl,
          type: 'image/jpeg',
          width: 1200,
          height: 630,
          alt: post.title
        }
      ],
      type: 'article'
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl]
    }
  }
}

export default async function SharePostPage({ params }: Props) {
  const { id } = await params
  return <PostRedirectClient postId={id} />
}
