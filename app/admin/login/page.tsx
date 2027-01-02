'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import Cookies from 'js-cookie';
import { auth, db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { ADMIN_EMAIL, isAdminEmail } from '@/lib/admin';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const { user, loading: authLoading, isAdmin } = useAuth();

  const [email, setEmail] = useState(ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetSending, setResetSending] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  useEffect(() => {
    if (!authLoading && user && isAdmin) {
      Cookies.set('admin_session', 'true', { expires: 7, path: '/' });
      router.replace('/admin');
    }
  }, [authLoading, user, isAdmin, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!isAdminEmail(trimmedEmail)) {
      setError(
        `Acceso restringido. Solo el correo administrador (${ADMIN_EMAIL}) está autorizado.`
      );
      return;
    }

    setLoading(true);
    try {
      const credential = await signInWithEmailAndPassword(auth, trimmedEmail, password);

      if (!isAdminEmail(credential.user.email)) {
        await signOut(auth);
        setError('Esta cuenta no tiene permisos de administrador.');
        setLoading(false);
        return;
      }

      // Sincronizamos el rol admin en Firestore sin bloquear el acceso si hubiera restricciones
      try {
        await setDoc(
          doc(db, 'usuarios', credential.user.uid),
          {
            uid: credential.user.uid,
            email: credential.user.email,
            nombre: credential.user.displayName || 'Administrador Tekdrive',
            rol: 'admin',
            ultimaSesion: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (syncErr) {
        console.warn('No se pudo sincronizar el perfil admin en Firestore:', syncErr);
      }

      Cookies.set('session', 'true', { expires: 7, path: '/' });
      Cookies.set('admin_session', 'true', { expires: 7, path: '/' });

      const urlParams = new URLSearchParams(window.location.search);
      const redirectParam = urlParams.get('redirect');
      const destination =
        redirectParam && redirectParam.startsWith('/admin') && redirectParam !== '/admin/login'
          ? redirectParam
          : '/admin';

      window.location.href = destination;
    } catch (err: unknown) {
      setLoading(false);
      const code = (err as { code?: string })?.code;
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError(
          'Credenciales incorrectas. Verifica la contraseña o asegúrate de que la cuenta admin exista en la base de datos.'
        );
      } else if (code === 'auth/too-many-requests') {
        setError('Demasiados intentos fallidos. Espera unos minutos e intenta nuevamente.');
      } else {
        setError('No se pudo iniciar sesión. Intenta nuevamente.');
      }
    }
  };

  const handlePasswordReset = async () => {
    setError('');
    setInfoMessage('');
    const targetEmail = email.trim().toLowerCase();

    if (!isAdminEmail(targetEmail)) {
      setError(`Solo se puede restablecer la contraseña del correo administrador (${ADMIN_EMAIL}).`);
      return;
    }

    setResetSending(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setInfoMessage(`Se envió un enlace de restablecimiento a ${targetEmail}.`);
    } catch {
      setError('No se pudo enviar el correo de recuperación. Verifica que la cuenta exista en la base de datos.');
    } finally {
      setResetSending(false);
    }
  };

  return (
    <main className="min-h-screen bg-white flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100">
          {/* Header */}
          <div className="bg-[#003853] px-8 py-8 text-center relative overflow-hidden">
            <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#db5576]/20 blur-2xl" />
            <div className="relative z-10 flex flex-col items-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-white text-[11px] font-bold uppercase tracking-[0.15em]">
                <ShieldCheck className="w-3.5 h-3.5" />
                TekDrive Admin Portal
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="p-8">
            <form onSubmit={handleLogin} className="space-y-5">
              {error && (
                <div className="bg-rose-50 text-rose-700 text-xs p-3.5 rounded-xl border border-rose-200 font-semibold flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {infoMessage && (
                <div className="bg-emerald-50 text-emerald-700 text-xs p-3.5 rounded-xl border border-emerald-200 font-semibold flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMessage}</span>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1.5 tracking-wider">
                  Correo Administrador
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={ADMIN_EMAIL}
                    className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#db5576]/30 focus:border-[#db5576] transition-all text-sm text-[#003853] font-medium"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[10px] font-black text-[#003853] uppercase tracking-wider">
                    Contraseña
                  </label>
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    disabled={resetSending}
                    className="text-[11px] font-semibold text-gray-400 hover:text-[#db5576] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {resetSending ? 'Enviando...' : '¿Olvidaste tu contraseña?'}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-11 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#db5576]/30 focus:border-[#db5576] transition-all text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#db5576] transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`w-full bg-[#db5576] hover:bg-[#c24a68] text-white font-bold py-3.5 rounded-xl transition-all uppercase tracking-widest text-xs shadow-lg shadow-[#db5576]/25 cursor-pointer ${
                  loading ? 'opacity-70 cursor-not-allowed' : 'active:scale-[0.99]'
                }`}
              >
                {loading ? 'Verificando acceso...' : 'Entrar al Portal Admin'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-gray-100 text-center">
              <p className="text-[11px] text-gray-400">
                Acceso exclusivo para{' '}
                <span className="font-semibold text-[#003853]">TekDrive Admin</span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-gray-400 hover:text-[#003853] text-xs font-bold uppercase tracking-widest transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver al sitio web
          </Link>
        </div>
      </div>
    </main>
  );
}
