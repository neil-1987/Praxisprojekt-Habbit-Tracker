import { redirect } from 'next/navigation'
import { getSessionState } from '@/features/auth/auth.data'
import { AppHeader } from './_components/app-header'
import { ServiceUnavailable } from './_components/service-unavailable'

// Never cached: after sign-out the back button must not show protected content (AC-14).
export const dynamic = 'force-dynamic'

/**
 * Signed-in frame. Second check behind src/proxy.ts (AC-11): no user, no content.
 * Carries the app-shell header on every signed-in page (PROJ-3, docs/app-shell.md).
 * Auth server unreachable → an outage notice instead of the page, never the content (BUG-2).
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionState()
  if (session.status === 'abgemeldet') redirect('/anmelden?grund=abgelaufen')

  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-[720px] px-4 py-8">
        {session.status === 'angemeldet' ? children : <ServiceUnavailable />}
      </main>
    </>
  )
}
