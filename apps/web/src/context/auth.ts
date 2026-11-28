import { createContext, useContext } from "react";

export type User = {
  id: number;
  email: string;
  username: string;
  status: "PENDING" | "ACTIVE";

  displayName: string | null;
  bio: string | null;
  website: string | null;
  avatarUrl: string | null;
  isPrivate: boolean
};

export type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
  isPrivate: boolean;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
