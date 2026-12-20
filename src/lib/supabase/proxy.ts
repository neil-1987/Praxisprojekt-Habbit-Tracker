// Session refresh for the request boundary (src/proxy.ts).
// Reads the auth cookies, lets Supabase refresh an expiring token, writes the new cookies
// onto both the request and the response, and returns who is signed in.
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isAuthRetryableFetchError, type User } from '@supabase/supabase-js'

export async function updateSession(
  request: NextRequest
): Promise<{ response: NextResponse; user: User | null; unreachable: boolean }> {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
          Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value))
        },
      },
    }
  )

  // getUser() asks the Auth server, so a deleted account or a revoked session is
  // recognised immediately (design.md → Technical Decisions). If the Auth server cannot be
  // asked, there is still no user (fails closed) — but the caller learns it was an outage,
  // not a sign-out (PROJ-3 BUG-2).
  let user: User | null = null
  let unreachable = false
  try {
    const { data, error } = await supabase.auth.getUser()
    user = error ? null : data.user
    unreachable = isAuthRetryableFetchError(error)
  } catch {
    user = null
    unreachable = true
  }

  return { response, user, unreachable }
}
