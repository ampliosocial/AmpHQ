import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Middleware session handler:
 * 1. Checks the current device session via secure cookies.
 * 2. Refreshes expired access tokens locally for this device.
 * 3. Enforces route-level authentication guards.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, {
            ...options,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
          })
        );
      },
    },
  });

  let user = null;
  try {
    // getClaims() verifies the session token locally when the project uses
    // signing keys (no network round trip), refreshing it when needed; pages
    // still run the full getUser() check before showing any data.
    const { data: claimsData, error: authError } = await supabase.auth.getClaims();
    const authUser = claimsData?.claims?.sub ? { id: claimsData.claims.sub } : null;

    if (authError) {
      if (
        authError.message?.includes('Refresh Token') ||
        authError.message?.includes('refresh_token_not_found') ||
        authError.status === 400
      ) {
        request.cookies.getAll().forEach((cookie) => {
          if (cookie.name.includes('sb-') || cookie.name.includes('auth')) {
            supabaseResponse.cookies.delete(cookie.name);
          }
        });
      }
    } else if (authUser) {
      user = authUser;
    }
  } catch {
    // Suppress unhandled auth exceptions
  }

  const { pathname } = request.nextUrl;

  const isAuthRoute =
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/forgot-password');

  const isProtectedDashboard =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/pipeline') ||
    pathname.startsWith('/yt-sorting') ||
    pathname.startsWith('/prospect-engine') ||
    pathname.startsWith('/editors') ||
    pathname.startsWith('/clients') ||
    pathname.startsWith('/portal');

  // Root route check: redirect logged in users to /dashboard, guest to /login
  if (pathname === '/') {
    const url = request.nextUrl.clone();
    url.pathname = user ? '/dashboard' : '/login';
    return NextResponse.redirect(url);
  }

  // If user is not logged in and attempts to access protected dashboard / routes
  if (!user && isProtectedDashboard) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  // If logged in and attempts to visit login/register, redirect to dashboard
  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
