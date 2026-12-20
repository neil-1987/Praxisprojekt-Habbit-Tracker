import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/features/auth/auth.data'

// Never cached: after sign-out the back button must not show protected content (AC-14).
export const dynamic = 'force-dynamic'

/**
 * Signed-in frame. Second check behind src/proxy.ts (AC-11): no user, no content.
 * The header with logo and navigation is added by PROJ-3 (docs/app-shell.md).
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  if (!user) redirect('/anmelden?grund=abgelaufen')

  return <main className="mx-auto w-full max-w-[720px] px-4 py-8">{children}</main>
}
