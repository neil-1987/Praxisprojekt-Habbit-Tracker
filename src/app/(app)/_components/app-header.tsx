import Link from 'next/link'
import { SettingsIcon } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { LogoutButton } from '@/features/auth/components/logout-button'

/**
 * App-shell header (docs/app-shell.md, owner PROJ-3): logo → dashboard, settings, sign-out.
 * Shown on every signed-in page through src/app/(app)/layout.tsx (AC-1).
 */
export function AppHeader() {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-14 w-full max-w-[720px] items-center justify-between gap-2 px-4">
        <Link
          href="/"
          className="rounded-md text-lg font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Habit-<span className="text-primary">Tracker</span>
        </Link>
        <nav aria-label="Hauptnavigation" className="flex items-center gap-1">
          <Link href="/einstellungen" className={buttonVariants({ variant: 'ghost', className: 'h-10' })}>
            <SettingsIcon aria-hidden />
            <span className="max-sm:sr-only">Einstellungen</span>
          </Link>
          <LogoutButton />
        </nav>
      </div>
    </header>
  )
}
