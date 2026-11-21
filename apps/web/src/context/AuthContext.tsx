import { useEffect, useState, type ReactNode } from 'react';
import { api, setOnUnauthorized, tokenStorage } from '../lib/apiClient';
import { AuthContext, type User } from './auth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => tokenStorage.get() !== null);

  useEffect(() => {
    setOnUnauthorized(() => setUser(null));

    if (tokenStorage.get()) {
      api<{ user: User }>('/auth/me')
        .then((data) => setUser(data.user))
        .catch(() => setUser(null))
        .finally(() => setLoading(false));
    }

    return () => setOnUnauthorized(null);
  }, []);

  function login(token: string, nextUser: User) {
    tokenStorage.set(token);
    setUser(nextUser);
  }

  function updateUser(updatedUser: User) {
  setUser(updatedUser);
}

  async function logout() {
    await api('/auth/logout', { method: 'POST' }).catch(() => null);
    tokenStorage.clear();
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        updateUser,
        isPrivate: user?.isPrivate ?? false,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
