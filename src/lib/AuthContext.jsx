import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';
import { loadFamilyData, clearLocalData } from './db';
import { getKids } from './storage';
import { clearReturn, tabStorage } from './returnRoute';

const AuthContext = createContext(null);

export function AuthProvider({ children, loadFamily = false }) {
  const sessionUser = useRef(null);
  const familyRequest = useRef(null);
  const [supabaseUser, setSupabaseUser] = useState(null);
  const [currentKid, setCurrentKid] = useState(null);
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
    const timeout = setTimeout(() => {
      if (active && !authEventReceived) { setSessionError(true); setLoading(false); }
    }, 15_000);
    const applySession = (session) => {
      if (!active) return;
      clearTimeout(timeout);
      setSessionError(false);
      const next = session?.user ?? null;
      if (sessionUser.current !== next?.id) {
        familyRequest.current?.abort();
        clearLocalData();
        setReadyForUser(null);
        setDataError(false);
        sessionUser.current = next?.id ?? null;
        setCurrentKid(null);
      }
      setSupabaseUser((previous) => previous?.id === next?.id && previous?.email === next?.email ? previous : next);
      setLoading(false);
    };

    // The callback must stay synchronous: Supabase may hold an auth lock
    // while emitting events. Data requests run in the separate effect below.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      authEventReceived = true;
      if (event === 'SIGNED_OUT') {
        familyRequest.current?.abort();
        clearLocalData();
        clearReturn(tabStorage());
      }
      applySession(session);
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active || authEventReceived) return;
      if (error) throw error;
      applySession(data?.session);
    }).catch(() => {
      if (!active || authEventReceived) return;
      clearTimeout(timeout);
      setSessionError(true);
      setLoading(false);
    });

    // Safari can resume a frozen page after another tab refreshed or
    // signed out. Reconcile the current SDK session on a history restore.
    const resume = async event => {
      if (!event.persisted) return;
      try {
        const { data, error } = await supabase.auth.getSession();
        if (active && !error) applySession(data.session);
        else if (active) setSessionError(true);
      } catch { if (active) setSessionError(true); }
    };
    window.addEventListener('pageshow', resume);
    return () => {
      active = false;
      clearTimeout(timeout);
      window.removeEventListener('pageshow', resume);
      subscription.unsubscribe();
    };
  }, [sessionAttempt]);

  const userId = supabaseUser?.id;
  useEffect(() => { setCurrentKid(null); }, [loadFamily, userId]);

  useEffect(() => {
    if (!loadFamily || !userId) return;
    function refresh(event) {
      event.preventDefault();
      setDataAttempt(n => n + 1);
    }
    window.addEventListener('olt-pull-refresh', refresh);
    return () => window.removeEventListener('olt-pull-refresh', refresh);
  }, [loadFamily, userId]);

  useEffect(() => {
    setReadyForUser(null);
    setDataError(false);
    if (!loadFamily || !userId) { clearLocalData(); return; }
    const controller = new AbortController();
    familyRequest.current = controller;
    const timeout = setTimeout(() => {
      controller.abort();
      setDataError(true);
    }, 15_000);
    loadFamilyData(userId, controller.signal).then(() => {
      if (!controller.signal.aborted) {
        // Keep the selected child on an explicit refresh, but use fresh profile data.
        setCurrentKid(previous => previous ? getKids().find(kid => kid.id === previous.id) ?? null : null);
        setReadyForUser(userId);
      }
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
    familyRequest.current?.abort();
    clearReturn(tabStorage());
    clearLocalData();
    setSupabaseUser(null);
    setCurrentKid(null);
    setReadyForUser(null);
  };

  function chooseProfile(id) {
    setCurrentKid(getKids().find(kid => kid.id === id) ?? null);
  }

  const logout = () => setCurrentKid(null);

  return (
    <AuthContext.Provider value={{
      supabaseUser, currentKid, loading, dataReady: Boolean(loadFamily && userId && readyForUser === userId), sessionError, dataError,
      retrySession, retryData, authConfigured: Boolean(supabase),
      signInWithGoogle, signOut, chooseProfile, logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
