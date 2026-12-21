import { installPullToRefresh } from './lib/pullToRefresh';
import { returnRoute } from './lib/returnRoute';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthContext';
import BackButton from './components/BackButton';
import NavBar from './components/NavBar';
import AllApps from './pages/AllApps';
import Shopping from './pages/Shopping';
import Connections from './pages/Connections';
import TokenGenerator from './pages/TokenGenerator';
import Studio from './pages/Studio';
import Login from './pages/Login';
import KidPicker from './pages/KidPicker';
import Rentals from './pages/Rentals';
import Today from './pages/Today';
import History from './pages/History';
import Dashboard from './pages/Dashboard';
import Report from './pages/Report';
import Rewards from './pages/Rewards';
import ParentHome from './pages/ParentHome';
import ParentKids from './pages/ParentKids';
import ParentGoals from './pages/ParentGoals';
import ParentReport from './pages/ParentReport';
import SchoolWeek from './pages/SchoolWeek';
import Reminders from './pages/Reminders';

const Widgets = lazy(() => import('./pages/Widgets'));
const Piano = lazy(() => import('./pages/Piano'));
const Benefits = lazy(() => import('./pages/Benefits'));
const Counters = lazy(() => import('./pages/Counters'));
const LibraryTracker = lazy(() => import('./pages/LibraryTracker'));
const FamilyBooks = lazy(() => import('./pages/FamilyBooks'));

function Spinner() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center">
      <div className="size-9 rounded-full border-4 border-green-200 border-t-green-800 animate-spin"></div>
      <p className="mt-4 text-lg font-semibold text-emerald-800">Loading...</p>
    </div>
  );
}

function LoadError({ message, retry }) {
  return (
    <main className="min-h-screen grid place-content-center gap-4 px-6 text-center">
      <p role="alert" className="text-lg font-semibold text-gray-800">{message}</p>
      <button onClick={retry} className="mx-auto rounded-xl bg-emerald-800 px-5 py-3 text-white">
        Try again
      </button>
    </main>
  );
}

function Session({ page }) {
  return <AuthProvider loadFamily={page === 'family'}><SessionContent page={page} /></AuthProvider>;
}

// Only a pending OAuth return needs to wait for Supabase. Ordinary visitors
// can browse even if the session service is unavailable.
function Home() {
  const { loading, supabaseUser } = useAuth();
  const [pending] = useState(() => {
    try { return Boolean(sessionStorage.getItem('olt_return')); }
    catch { return false; }
  });
  if (pending && loading) return <Spinner />;
  if (pending && supabaseUser) return <ReturnFromGoogle />;
  return <Navigate to="/apps/" replace />;
}

function ReturnFromGoogle() {
  const navigate = useNavigate();
  const returned = useRef(false);
  useEffect(() => {
    if (returned.current) return;
    returned.current = true;
    let target;
    try {
      target = sessionStorage.getItem('olt_return');
      sessionStorage.removeItem('olt_return');
    } catch { /* Restricted storage falls back to All apps. */ }
    const path = returnRoute(target);
    if (path === '/workout/') window.location.replace(path);
    else navigate(path, { replace: true });
  }, [navigate]);
  return <Spinner />;
}

function SessionContent({ page }) {
  const { supabaseUser, loading, dataReady, sessionError, dataError, retrySession, retryData } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Spinner />;
  if (sessionError) return <LoadError message="We couldn’t check your sign-in. Try again in a moment." retry={retrySession} />;
  if (page === 'login') return supabaseUser ? <Navigate to="/apps/" replace /> : <Login />;
  if (!supabaseUser) return <Navigate to="/login" state={{ from: returnRoute(pathname) }} replace />;
  if (page === 'benefits') return <Suspense fallback={<Spinner />}><Benefits key={supabaseUser.id} /></Suspense>;
  if (page === 'counters') return <Suspense fallback={<Spinner />}><Counters key={supabaseUser.id} /></Suspense>;
  if (page === 'library') return <Suspense fallback={<Spinner />}><LibraryTracker key={supabaseUser.id} /></Suspense>;
  if (page === 'family-books') return <Suspense fallback={<Spinner />}><FamilyBooks key={supabaseUser.id} /></Suspense>;
  if (page === 'piano') return <Suspense fallback={<Spinner />}><Piano key={supabaseUser.id} /></Suspense>;
  if (page === 'widgets') return <Suspense fallback={<Spinner />}><Widgets key={supabaseUser.id} /></Suspense>;
  if (page === 'connections') return <Connections key={supabaseUser.id} />;
  if (page === 'token-generator') return <TokenGenerator key={supabaseUser.id} />;
  if (page === 'shopping') return <Shopping key={supabaseUser.id} />;
  if (page === 'studio') return <Studio key={supabaseUser.id + pathname} />;
  if (page === 'reminders') return <Reminders key={supabaseUser.id} />;
  if (page === 'rentals') return <Rentals key={supabaseUser.id} />;
  if (dataError) return <><BackButton /><LoadError message="We couldn’t load your family’s data. Nothing was reset." retry={retryData} /></>;
  return dataReady ? <Outlet /> : <Spinner />;
}

function Workspace({ parent = false }) {
  const { currentKid } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  if (!parent && !currentKid) return <Navigate to="/goals" replace />;
  return (
    <div className="shell">
      <NavBar parent={parent} />
      <div className="workspace">
        <BackButton profiles />
        <main className="content"><Outlet /></main>
      </div>
    </div>
  );
}

function ArcadeRedirect() {
  useEffect(() => { window.location.replace('/games/'); }, []);
  return <main className="content"><a className="primary" href="/games/">Open the Arcade</a></main>;
}

export default function App() {
  useEffect(() => installPullToRefresh({
    // A practice session and generated credentials must not be interrupted.
    enabled: () => !/^\/(studio\/(piano|widgets)|admin\/token-generator)\/?$/.test(window.location.pathname),
    refresh: () => {
      const refresh = new Event('olt-pull-refresh', { cancelable: true });
      if (window.dispatchEvent(refresh)) window.location.reload();
    },
  }), []);
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/game" element={<ArcadeRedirect />} />
        <Route element={<Session page="family" />}>
          <Route path="/goals" element={<KidPicker />} />
          <Route path="/pin/:kidId" element={<Navigate to="/goals" replace />} />
          <Route path="/parent/login" element={<Navigate to="/parent" replace />} />
          <Route element={<Workspace />}>
            <Route path="/today" element={<Today />} />
            <Route path="/history" element={<History />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/report" element={<Report />} />
            <Route path="/rewards" element={<Rewards />} />
          </Route>
          <Route element={<Workspace parent />}>
            <Route path="/parent" element={<ParentHome />} />
            <Route path="/parent/kids" element={<ParentKids />} />
            <Route path="/parent/goals" element={<ParentGoals />} />
            <Route path="/parent/report" element={<ParentReport />} />
            <Route path="/parent/school" element={<SchoolWeek />} />
          </Route>
        </Route>
        <Route path="/parent/reminders" element={<Session page="reminders" />} />
        <Route path="/benefits" element={<Session page="benefits" />} />
        <Route path="/counters" element={<Session page="counters" />} />
        <Route path="/library" element={<Session page="library" />} />
        <Route path="/family-books" element={<Navigate to="/studio/family-books" replace />} />
        <Route path="/studio/family-books" element={<Session page="family-books" />} />
        <Route path="/studio/piano" element={<Session page="piano" />} />
        <Route path="/studio/list" element={<Session page="shopping" />} />
        <Route path="/studio/widgets" element={<Session page="widgets" />} />
        <Route path="/studio/connections" element={<Session page="connections" />} />
        <Route path="/admin/token-generator" element={<Session page="token-generator" />} />
        <Route path="/studio/:id" element={<Session page="studio" />} />
        <Route path="/rentals/*" element={<Session page="rentals" />} />
        <Route path="/login" element={<Session page="login" />} />
        <Route path="/" element={<AuthProvider><Home /></AuthProvider>} />
        <Route path="/apps" element={<AuthProvider><AllApps /></AuthProvider>} />
        <Route path="*" element={<Navigate to="/apps/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
