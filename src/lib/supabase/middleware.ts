import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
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
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Check user session safely without dumping raw AuthApiError in console on stale/deleted tokens
  let user = null;
  try {
    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      // Clear all auth cookies when refresh token is invalid or expired
      if (
        authError.name === 'AuthApiError' ||
        authError.code === 'refresh_token_not_found' ||
        authError.message?.toLowerCase().includes('refresh token')
      ) {
        const allCookies = request.cookies.getAll();
        allCookies.forEach((c) => {
          if (c.name.startsWith('sb-') || c.name.includes('auth-token')) {
            request.cookies.delete(c.name);
            supabaseResponse.cookies.delete(c.name);
          }
        });
      }
    } else {
      user = authUser;
    }
  } catch {
    // Suppress unhandled auth exceptions
  }

  const isAuthRoute =
    request.nextUrl.pathname.startsWith('/login') ||
    request.nextUrl.pathname.startsWith('/register') ||
    request.nextUrl.pathname.startsWith('/forgot-password');

  const isProtectedDashboard = request.nextUrl.pathname.startsWith('/dashboard');

  // If user is not logged in and attempts to access protected dashboard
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
