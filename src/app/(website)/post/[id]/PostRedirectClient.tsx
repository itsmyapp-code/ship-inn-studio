'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function PostRedirectClient({ postId }: { postId: string }) {
  const router = useRouter()
  const targetUrl = `/demo-posh-7924?post=${encodeURIComponent(postId)}`

  useEffect(() => {
    router.replace(targetUrl)
  }, [router, targetUrl])

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center font-sans">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 max-w-md shadow-sm space-y-3">
        <div className="text-3xl">⚓</div>
        <h1 className="text-lg font-extrabold text-slate-900">Opening The Ship Inn Post…</h1>
        <p className="text-xs text-slate-500">
          Taking you straight to the full post, photos &amp; menu at The Ship Inn, Porlock Weir.
        </p>
        <Link
          href={targetUrl}
          className="inline-block mt-2 px-4 py-2 rounded-xl bg-slate-900 text-amber-300 text-xs font-extrabold"
        >
          Open Post Now →
        </Link>
      </div>
    </div>
  )
}
