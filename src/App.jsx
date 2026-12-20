import { canonicalPath, tabStorage, clearReturn, isFamilyRoute, loginDestination, loginPath, pendingReturn } from './lib/returnRoute';
import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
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

const Piano = lazy(() => import('./pages/Piano'));
const LibraryTracker = lazy(() => import('./pages/LibraryTracker'));
const FamilyBooks = lazy(() => import('./pages/FamilyBooks'));

function Spinner() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center">
      <div aria-hidden="true" className="size-9 rounded-full border-4 border-green-200 border-t-green-800 animate-spin"></div>
      <p role="status" className="mt-4 text-lg font-semibold text-emerald-800">Loading...</p>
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

// The browser has one session provider. Only Family Goals loads family data.
function SessionRouter() {
  const { pathname } = useLocation();
  return <AuthProvider loadFamily={isFamilyRoute(pathname)}><AppRoutes /></AuthProvider>;
}

function ReturnTo({ path }) {
  useEffect(() => {
    if (path === '/workout/') window.location.replace(path);
  }, [path]);
  return path === '/workout/' ? <Spinner /> : <Navigate to={path} replace />;
}

function Home() {
  const { loading, supabaseUser, sessionError } = useAuth();
  const [target] = useState(() => pendingReturn(tabStorage()));
  useEffect(() => {
    if (!target || !loading) clearReturn(tabStorage());
  }, [target, loading]);
  if (target && loading) return <Spinner />;
  if (target && sessionError) return <Navigate to={loginPath(target)} replace />;
  if (target) return supabaseUser ? <ReturnTo path={target} /> : <Navigate to={loginPath(target)} replace />;
  return <Navigate to="/apps/" replace />;
}

function Session({ page }) {
  const { supabaseUser, loading, dataReady, sessionError, dataError, retrySession, retryData } = useAuth();
  const { pathname, search } = useLocation();
  if (loading) return <Spinner />;
  if (sessionError) return <LoadError message="We couldn’t check your sign-in. Try again in a moment." retry={retrySession} />;
  if (page !== 'login' && !canonicalPath(pathname)) return <Navigate to="/apps/" replace />;
  if (page === 'login') return supabaseUser ? <ReturnTo path={loginDestination(search)} /> : <Login />;
  if (!supabaseUser) return <Navigate to={loginPath(pathname)} replace />;
  if (page === 'library') return <Suspense fallback={<Spinner />}><LibraryTracker key={supabaseUser.id} /></Suspense>;
  if (page === 'family-books') return <Suspense fallback={<Spinner />}><FamilyBooks key={supabaseUser.id} /></Suspense>;
  if (page === 'piano') return <Suspense fallback={<Spinner />}><Piano key={supabaseUser.id} /></Suspense>;
  if (page === 'connections') return <Connections key={supabaseUser.id} />;
  if (page === 'token-generator') return <TokenGenerator key={supabaseUser.id} />;
  if (page === 'shopping') return <Shopping key={supabaseUser.id} />;
  if (page === 'studio') return <Studio key={supabaseUser.id + pathname} />;
  if (page === 'reminders') return <Reminders key={supabaseUser.id} />;
  if (page === 'rentals') return <Rentals key={supabaseUser.id} />;
  if (dataError) return <><BackButton /><LoadError message="We couldn’t load your family’s data. Nothing was reset." retry={retryData} /></>;
  return dataReady ? <Outlet key={supabaseUser.id} /> : <Spinner />;
}

function Workspace({ parent = false }) {
  const { currentKid } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  if (!parent && !currentKid) return <Navigate to="/goals" state={{ profileNext: pathname }} replace />;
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

function AppRoutes() {
  return (
      <Routes>
        <Route caseSensitive path="/game" element={<ArcadeRedirect />} />
        <Route element={<Session page="family" />}>
          <Route caseSensitive path="/goals" element={<KidPicker />} />
          <Route element={<Workspace />}>
            <Route caseSensitive path="/today" element={<Today />} />
            <Route caseSensitive path="/history" element={<History />} />
            <Route caseSensitive path="/dashboard" element={<Dashboard />} />
            <Route caseSensitive path="/report" element={<Report />} />
            <Route caseSensitive path="/rewards" element={<Rewards />} />
          </Route>
          <Route element={<Workspace parent />}>
            <Route caseSensitive path="/parent" element={<ParentHome />} />
            <Route caseSensitive path="/parent/kids" element={<ParentKids />} />
            <Route caseSensitive path="/parent/goals" element={<ParentGoals />} />
            <Route caseSensitive path="/parent/report" element={<ParentReport />} />
            <Route caseSensitive path="/parent/school" element={<SchoolWeek />} />
          </Route>
        </Route>
        <Route caseSensitive path="/pin/:kidId" element={<Navigate to="/goals" replace />} />
        <Route caseSensitive path="/parent/login" element={<Navigate to="/parent" replace />} />
        <Route caseSensitive path="/parent/reminders" element={<Session page="reminders" />} />
        <Route caseSensitive path="/library" element={<Session page="library" />} />
        <Route caseSensitive path="/family-books" element={<Navigate to="/studio/family-books" replace />} />
        <Route path="/studio/family-books" element={<Session page="family-books" />} caseSensitive />
        <Route caseSensitive path="/studio/piano" element={<Session page="piano" />} />
        <Route caseSensitive path="/studio/list" element={<Session page="shopping" />} />
        <Route caseSensitive path="/studio/connections" element={<Session page="connections" />} />
        <Route caseSensitive path="/admin/token-generator" element={<Session page="token-generator" />} />
        <Route caseSensitive path="/studio/:id" element={<Session page="studio" />} />
        <Route caseSensitive path="/rentals/*" element={<Session page="rentals" />} />
        <Route caseSensitive path="/login" element={<Session page="login" />} />
        <Route caseSensitive path="/" element={<Home />} />
        <Route caseSensitive path="/apps" element={<AllApps />} />
        <Route caseSensitive path="*" element={<Navigate to="/apps/" replace />} />
      </Routes>
  );
}

export default function App() {
  return <BrowserRouter><SessionRouter /></BrowserRouter>;
}
