import Link from 'next/link'

/** Signed-out frame: no header, one centred card (docs/app-shell.md). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center justify-center gap-2 text-lg font-semibold">
          <span aria-hidden className="block size-7 rounded-[0.75rem] bg-gradient-to-br from-accent to-primary" />
          Habit-Tracker
        </div>
        {children}
        <p className="text-center text-sm text-muted-foreground">
          <Link href="/datenschutz" className="underline-offset-4 hover:text-foreground hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            Datenschutz
          </Link>
        </p>
      </div>
    </main>
  )
}
