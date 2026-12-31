'use client';

import { ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import Cookies from 'js-cookie';
import { auth } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { ADMIN_EMAIL } from '@/lib/admin';
import {
  LayoutDashboard,
  Car,
  CalendarCheck,
  Users,
  LogOut,
  Menu,
  X,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Resumen', href: '/admin', icon: LayoutDashboard },
  { label: 'Vehículos', href: '/admin/vehiculos', icon: Car },
  { label: 'Reservaciones', href: '/admin/reservas', icon: CalendarCheck },
  { label: 'Usuarios', href: '/admin/usuarios', icon: Users },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, isAdmin } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isLoginPage = pathname === '/admin/login';

  useEffect(() => {
    if (isLoginPage || loading) return;

    if (!user) {
      Cookies.remove('admin_session', { path: '/' });
      const redirectParam = pathname ? `?redirect=${encodeURIComponent(pathname)}` : '';
      router.replace(`/admin/login${redirectParam}`);
    } else if (!isAdmin) {
      Cookies.remove('admin_session', { path: '/' });
    }
  }, [isLoginPage, loading, user, isAdmin, pathname, router]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  const handleLogout = async () => {
    try {
      await signOut(auth);
      Cookies.remove('session', { path: '/' });
      Cookies.remove('admin_session', { path: '/' });
      window.location.href = '/admin/login';
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#f8f9fb] flex flex-col items-center justify-center gap-4">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#db5576]" />
        <p className="text-xs font-bold uppercase tracking-widest text-[#003853]">
          Verificando acceso administrativo...
        </p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#f8f9fb] flex items-center justify-center p-6">
        <div className="bg-white max-w-md w-full rounded-2xl shadow-xl border border-gray-100 overflow-hidden text-center">
          <div className="bg-[#003853] p-8">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#db5576]/20 flex items-center justify-center mb-4">
              <ShieldAlert className="w-8 h-8 text-[#db5576]" />
            </div>
            <h1 className="text-white text-xl font-bold uppercase tracking-tight">
              Acceso Denegado
            </h1>
            <p className="text-blue-100 text-xs mt-1 opacity-80">
              Portal Administrativo de Tekdrive
            </p>
          </div>
          <div className="p-8 space-y-5">
            <p className="text-sm text-gray-600 leading-relaxed">
              Iniciaste sesión como{' '}
              <span className="font-bold text-[#003853]">{user.email}</span>, pero esta
              cuenta no tiene permisos de administrador.
            </p>
            <p className="text-xs text-gray-400 bg-gray-50 p-3 rounded-xl border border-gray-100">
              Solo la cuenta autorizada (<span className="font-semibold text-[#003853]">{ADMIN_EMAIL}</span>) puede acceder a este panel.
            </p>
            <div className="flex flex-col gap-3 pt-2">
              <button
                onClick={handleLogout}
                className="w-full bg-[#db5576] hover:bg-[#c24a68] text-white font-bold py-3 rounded-xl text-xs uppercase tracking-widest transition-colors cursor-pointer"
              >
                Cambiar a cuenta Admin
              </button>
              <Link
                href="/"
                className="w-full bg-gray-100 hover:bg-gray-200 text-[#003853] font-bold py-3 rounded-xl text-xs uppercase tracking-widest transition-colors"
              >
                Volver al sitio público
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeNav =
    NAV_ITEMS.find((item) =>
      item.href === '/admin' ? pathname === '/admin' : pathname?.startsWith(item.href)
    ) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#f8f9fb] flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-60 bg-[#003853] text-white flex flex-col justify-between transition-transform duration-200 ease-in-out shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="h-16 px-6 border-b border-white/10 flex items-center justify-between">
            <Link href="/admin" className="flex flex-col">
              <span className="text-lg font-black uppercase tracking-wider text-white leading-none">
                TEKDRIVE
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#db5576] mt-1">
                Admin Portal
              </span>
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-white/70 hover:text-white p-1"
              aria-label="Cerrar menú"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="p-4 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/admin'
                  ? pathname === '/admin'
                  : pathname?.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-[#db5576] text-white shadow-md shadow-black/20'
                      : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-white/10">
          <div className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-emerald-300 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                Administrador
              </div>
              <p className="text-xs text-white/90 truncate font-medium">
                {user.email}
              </p>
            </div>
            <button
              onClick={handleLogout}
              title="Cerrar Sesión"
              aria-label="Cerrar Sesión"
              className="shrink-0 p-2 rounded-lg text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-gray-100 px-3 sm:px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#003853] hover:bg-gray-100 transition-colors"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-[#003853] uppercase tracking-tight leading-none">
                {activeNav.label}
              </h1>
              <p className="text-[11px] text-gray-400 mt-0.5 hidden sm:block">
                Panel de Control • Tekdrive Rent a Car
              </p>
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-3 sm:p-4 w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
