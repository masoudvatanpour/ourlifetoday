import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from './supabase';
import { loadFamilyData, clearLocalData } from './db';
import { getKids, getSettings } from './storage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [supabaseUser, setSupabaseUser] = useState(null);
  const [currentKid, setCurrentKid] = useState(null);
  const [isParent, setIsParent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [readyForUser, setReadyForUser] = useState(null);
  const [sessionError, setSessionError] = useState(false);
  const [dataError, setDataError] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [dataAttempt, setDataAttempt] = useState(0);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }

    let active = true;
    let authEventReceived = false;
    const applySession = (session) => {
      if (!active) return;
      setSessionError(false);
      setSupabaseUser((previous) => {
        const next = session?.user ?? null;
        return previous?.id === next?.id ? previous : next;
      });
      setLoading(false);
    };

    // The callback must stay synchronous: Supabase may hold an auth lock
    // while emitting events. Data requests run in the separate effect below.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      authEventReceived = true;
      if (event === 'SIGNED_OUT') clearLocalData();
      applySession(session);
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active || authEventReceived) return;
      if (error) throw error;
      applySession(data?.session);
    }).catch(() => {
      if (!active || authEventReceived) return;
      setSessionError(true);
      setLoading(false);
    });

    return () => { active = false; subscription.unsubscribe(); };
  }, [sessionAttempt]);

  const userId = supabaseUser?.id;
  useEffect(() => {
    setCurrentKid(null);
    setIsParent(false);
    setReadyForUser(null);
    setDataError(false);
    if (!userId) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      setDataError(true);
    }, 15_000);
    loadFamilyData(userId, controller.signal).then(() => {
      if (!controller.signal.aborted) setReadyForUser(userId);
    }).catch(() => {
      if (!controller.signal.aborted) setDataError(true);
    }).finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [userId, dataAttempt]);

  const retrySession = () => {
    setSessionError(false);
    setLoading(true);
    setSessionAttempt((n) => n + 1);
  };
  const retryData = () => {
    setDataError(false);
    setDataAttempt((n) => n + 1);
  };
  const signInWithGoogle = () => {
    if (!supabase) throw new Error('Google sign-in is not configured');
    return supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    clearLocalData();
    setSupabaseUser(null);
    setCurrentKid(null);
    setIsParent(false);
    setReadyForUser(null);
  };

  const loginKid = (kidId, pin) => {
    const kid = getKids().find((k) => k.id === kidId);
    if (kid && kid.pin === pin) {
      setCurrentKid(kid);
      setIsParent(false);
      return true;
    }
    return false;
  };

  const loginParent = (pin) => {
    if (getSettings().parentPin === pin) {
      setIsParent(true);
      setCurrentKid(null);
      return true;
    }
    return false;
  };

  const logout = () => { setCurrentKid(null); setIsParent(false); };

  const refreshKid = () => {
    if (currentKid) {
      const updated = getKids().find((k) => k.id === currentKid.id);
      if (updated) setCurrentKid(updated);
    }
  };

  return (
    <AuthContext.Provider value={{
      supabaseUser, currentKid, isParent, loading, dataReady: Boolean(userId && readyForUser === userId), sessionError, dataError,
      retrySession, retryData, authConfigured: Boolean(supabase),
      signInWithGoogle, signOut, loginKid, loginParent, logout, refreshKid,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
