'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { isAdminEmail } from '@/lib/admin';
import Cookies from 'js-cookie';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isAdmin: false,
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        Cookies.set('session', 'true', { expires: 7, path: '/' });
        if (isAdminEmail(currentUser.email)) {
          Cookies.set('admin_session', 'true', { expires: 7, path: '/' });
        } else {
          Cookies.remove('admin_session', { path: '/' });
        }
      } else {
        Cookies.remove('session', { path: '/' });
        Cookies.remove('admin_session', { path: '/' });
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const isAdmin = isAdminEmail(user?.email);

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
