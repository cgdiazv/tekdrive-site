import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const session = request.cookies.get('session');
  const adminSession = request.cookies.get('admin_session');
  const { pathname } = request.nextUrl;

  // 1. Proteger rutas del portal de administración (excepto /admin/login)
  if (pathname.startsWith('/admin') && pathname !== '/admin/login' && !adminSession) {
    const loginUrl = new URL('/admin/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 2. Si ya hay sesión admin activa y visita /admin/login, redirigir al dashboard
  if (pathname === '/admin/login' && adminSession) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  // 3. Proteger rutas privadas de cliente
  if (pathname.startsWith('/cuenta') && !session) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // 4. Evitar login doble de cliente
  if ((pathname === '/login' || pathname === '/register') && session) {
    return NextResponse.redirect(new URL('/cuenta', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/cuenta/:path*', '/login', '/register', '/admin/:path*'],
};
