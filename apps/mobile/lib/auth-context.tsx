import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { auth } from "./firebase";

interface AuthState {
  user: User | null;
  role: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // getIdToken() must work correctly no matter how early a screen calls it
  // (a mounting screen's effect can fire before the auth-restore promise
  // settles) — see the equivalent bug + fix writeup in apps/web/lib/auth-context.tsx.
  const idTokenRef = useRef<string | null>(null);
  const resolveReadyRef = useRef<() => void>();
  const readyRef = useRef<Promise<void> | null>(null);
  if (!readyRef.current) {
    readyRef.current = new Promise<void>((resolve) => {
      resolveReadyRef.current = resolve;
    });
  }

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const result = await u.getIdTokenResult();
        setRole((result.claims.role as string) || "end_user");
        idTokenRef.current = result.token;
      } else {
        setRole(null);
        idTokenRef.current = null;
      }
      setLoading(false);
      resolveReadyRef.current?.();
    });
  }, []);

  const value: AuthState = {
    user,
    role,
    loading,
    signIn: async (email, password) => {
      await signInWithEmailAndPassword(auth, email, password);
    },
    signUp: async (email, password) => {
      await createUserWithEmailAndPassword(auth, email, password);
    },
    signOut: () => firebaseSignOut(auth),
    getIdToken: async () => {
      await readyRef.current;
      return idTokenRef.current ?? (auth.currentUser ? auth.currentUser.getIdToken() : null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
