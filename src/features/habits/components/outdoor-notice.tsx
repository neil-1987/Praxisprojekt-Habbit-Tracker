'use client'

import { Suspense, use } from 'react'
import { InfoIcon } from 'lucide-react'

/**
 * A hint under an open outdoor habit (PROJ-2 AC-9–AC-11). The habits feature only knows "a hint
 * text that may arrive later" — what it says is decided elsewhere (the dashboard wires in the
 * weather). Nothing is shown while it loads, and nothing when there is no hint.
 */
export function OutdoorNotice({ notice }: { notice: Promise<string | null> }) {
  return (
    <Suspense fallback={null}>
      <NoticeText notice={notice} />
    </Suspense>
  )
}

function NoticeText({ notice }: { notice: Promise<string | null> }) {
  const text = use(notice)
  if (!text) return null
  return (
    <p role="note" className="flex items-start gap-2 rounded-lg bg-warning px-3 py-2 text-sm text-warning-foreground">
      <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{text}</span>
    </p>
  )
}
