import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';
import { loadFamilyData, clearLocalData } from './db';
import { getKids, getSettings } from './storage';

const AuthContext = createContext(null);

export function AuthProvider({ children, loadFamily = false }) {
  const sessionUser = useRef(null);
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
      const next = session?.user ?? null;
      if (sessionUser.current !== next?.id) {
        if (sessionUser.current) clearLocalData();
        sessionUser.current = next?.id ?? null;
        setCurrentKid(null);
        setIsParent(false);
      }
      setSupabaseUser((previous) => previous?.id === next?.id ? previous : next);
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
    if (!loadFamily || !userId) return;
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
  }, [loadFamily, userId, dataAttempt]);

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
    if (supabase) {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    }
    clearLocalData();
    setSupabaseUser(null);
    setCurrentKid(null);
    setIsParent(false);
    setReadyForUser(null);
  };

  const loginKid = (kidId, pin) => {
    if (!userId || readyForUser !== userId) return false;
    const kid = getKids().find((k) => k.id === kidId);
    if (kid && kid.pin === pin) {
      setCurrentKid(kid);
      setIsParent(false);
      return true;
    }
    return false;
  };

  const loginParent = (pin) => {
    if (userId && readyForUser === userId && getSettings().parentPin === pin) {
      setIsParent(true);
      setCurrentKid(null);
      return true;
    }
    return false;
  };

  const logout = () => { setCurrentKid(null); setIsParent(false); };

  return (
    <AuthContext.Provider value={{
      supabaseUser, currentKid, isParent, loading, dataReady: Boolean(userId && readyForUser === userId), sessionError, dataError,
      retrySession, retryData, authConfigured: Boolean(supabase),
      signInWithGoogle, signOut, loginKid, loginParent, logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
