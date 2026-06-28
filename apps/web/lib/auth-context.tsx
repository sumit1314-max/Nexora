"use client";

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

  // Page components mount and fire their own data-fetch effects as soon as
  // they're rendered — Shell's `if (loading) return <Loading/>` only stops
  // Shell's own output, it does NOT stop a child page component from
  // mounting and scheduling its effects (those are determined by the page's
  // own render, which already happened by the time Shell decides what to
  // show). So getIdToken() itself must wait for the first auth check to
  // resolve, no matter how early a caller invokes it. A ref (not state) is
  // required here: a closure created before the auth check resolves would
  // otherwise capture a stale `null` even after the awaited promise settles.
  const idTokenRef = useRef<string | null>(null);
  const resolveReadyRef = useRef<() => void>();
  const readyRef = useRef<Promise<void> | null>(null);
  // Lazy-init guard: the Promise constructor below has a side effect
  // (capturing its resolver). Passing `new Promise(...)` directly as
  // useRef's initial value would re-evaluate that expression on every
  // render (it's just a JS argument), overwriting resolveReadyRef with a
  // resolver for a promise nobody awaits, while the actually-awaited
  // promise (frozen at first render by useRef) never resolves. The `if`
  // guard ensures the side effect truly runs only once.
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
