// Request boundary (Next.js 16 "proxy"): redirects by sign-in state before any page renders.
//   signed out + protected page  → /anmelden          (AC-11)
//   signed in  + /anmelden|/registrieren → /          (AC-12)
//   Auth server unreachable      → no redirect; the (app) layout shows the outage and no content
//                                  (PROJ-3 BUG-2)
//   /datenschutz is always reachable.
import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/proxy'

const AUTH_PAGES = ['/anmelden', '/registrieren']
const PUBLIC_PAGES = ['/datenschutz']

function matches(pathname: string, paths: string[]) {
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

function redirectTo(request: NextRequest, pathname: string, from: NextResponse, search = '') {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  url.search = search
  const redirect = NextResponse.redirect(url)
  // Keep any refreshed (or cleared) session cookies.
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
  return redirect
}

export async function proxy(request: NextRequest) {
  const { response, user, unreachable } = await updateSession(request)
  const { pathname } = request.nextUrl

  if (matches(pathname, PUBLIC_PAGES)) return response

  if (matches(pathname, AUTH_PAGES)) {
    return user ? redirectTo(request, '/', response) : response
  }

  // Outage, not sign-out: let the layout render its notice. It has no user either, so it
  // shows no protected content (fail closed).
  if (!user && unreachable) return response

  if (!user) {
    // A request that still carries auth cookies had a session that is no longer valid (EC-3, EC-6).
    const hadSession = request.cookies.getAll().some((cookie) => cookie.name.startsWith('sb-'))
    return redirectTo(request, '/anmelden', response, hadSession ? '?grund=abgelaufen' : '')
  }

  return response
}

export const config = {
  // Everything except Next.js internals and static files.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
}
