import { installPullToRefresh } from './lib/pullToRefresh';
import { isStudioOwner } from './lib/studioOwner';
import { returnRoute } from './lib/returnRoute';
import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthContext';
import BackButton from './components/BackButton';
import NavBar from './components/NavBar';
import AllApps from './pages/AllApps';
import Login from './pages/Login';
import KidPicker from './pages/KidPicker';
import Today from './pages/Today';
import History from './pages/History';
import Dashboard from './pages/Dashboard';
import Report from './pages/Report';
import Rewards from './pages/Rewards';
import ParentHome from './pages/ParentHome';
import ParentKids from './pages/ParentKids';
import ParentGoals from './pages/ParentGoals';
import ParentReport from './pages/ParentReport';

const MealPlanner = lazy(() => import('./pages/MealPlanner'));
const FamilyPlanner = lazy(() => import('./pages/FamilyPlanner'));
const Mira = lazy(() => import('./pages/Mira'));
const Shopping = lazy(() => import('./pages/Shopping'));
const UsageReports = lazy(() => import('./pages/UsageReports'));
const MessageBus = lazy(() => import('./pages/MessageBus'));
const ExternalAccounts = lazy(() => import('./pages/ExternalAccounts'));
const Connections = lazy(() => import('./pages/Connections'));
const Studio = lazy(() => import('./pages/Studio'));
const Rentals = lazy(() => import('./pages/Rentals'));
const Reminders = lazy(() => import('./pages/Reminders'));
const Widgets = lazy(() => import('./pages/Widgets'));
const Finglish = lazy(() => import('./pages/Finglish'));
const Piano = lazy(() => import('./pages/Piano'));
const Benefits = lazy(() => import('./pages/Benefits'));
const HomeDashboard = lazy(() => import('./pages/HomeDashboard'));
const Counters = lazy(() => import('./pages/Counters'));
const YearlyGoals = lazy(() => import('./pages/YearlyGoals'));
const LibraryTracker = lazy(() => import('./pages/LibraryTracker'));
const FamilyBooks = lazy(() => import('./pages/FamilyBooks'));
const DiceRoller = lazy(() => import('./pages/DiceRoller'));

function Spinner() {
  return (
    <main className="route-loading" role="status" aria-live="polite">
      <div className="panel route-skeleton" aria-hidden="true"><i/><i/><i/><i/></div>
      <p className="font-semibold">Loading app…</p>
    </main>
  );
}

function LoadError({ message, retry }) {
  return (
    <main className="min-h-screen grid place-content-center gap-4 px-6 text-center">
      <p role="alert" className="text-lg font-semibold text-gray-800">{message}</p>
      <button onClick={retry} className="primary mx-auto">
        Try again
      </button>
    </main>
  );
}

// A missing lazy chunk (e.g. when a new deployment replaces old assets) or a
// render failure must not leave the signed-in user with a blank screen.
class RouteErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="route-loading" role="alert">
      <section className="panel route-skeleton">
        <h1>Couldn’t open this app</h1>
        <p>Reload to load the latest version. Unsaved changes may be lost.</p>
        <div className="flex flex-wrap gap-3">
          <button className="primary" onClick={() => window.location.reload()}>Try again</button>
          <a className="olt-quiet" href="/apps/">All apps</a>
        </div>
      </section>
    </main>;
  }
}
function DeferredPage({ children }) {
  return <RouteErrorBoundary><Suspense fallback={<Spinner />}>{children}</Suspense></RouteErrorBoundary>;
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
  // Root renders All apps directly — no redirect hop or landing flash.
  return <AllApps />;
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

function OwnerOnly({userId,children}) {
  const [state,setState]=useState('checking');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    isStudioOwner(userId,controller.signal).then(allowed=>{
      if(!controller.signal.aborted)setState(allowed?'allowed':'denied');
    }).catch(()=>{if(!controller.signal.aborted)setState('error');});
    return ()=>controller.abort();
  },[userId,attempt]);
  if(state==='checking')return <Spinner />;
  if(state==='error')return <LoadError message="Couldn’t check access." retry={()=>{
    setState('checking');
    setAttempt(n=>n+1);
  }} />;
  return state==='allowed'?children:<Navigate to="/apps/" replace />;
}

function SessionContent({ page }) {
  const { supabaseUser, loading, dataReady, sessionError, dataError, retrySession, retryData } = useAuth();
  const { pathname, search, hash } = useLocation();
  if (loading) return <Spinner />;
  if (sessionError) return <LoadError message="We couldn’t check your sign-in. Try again in a moment." retry={retrySession} />;
  if (page === 'login') return supabaseUser ? <Navigate to="/apps/" replace /> : <Login />;
  if (!supabaseUser) return <Navigate to="/login" state={{ from: returnRoute(pathname + search + (page === 'home' ? hash : '')) }} replace />;
  if (page === 'mira') return <DeferredPage key={supabaseUser.id + page}><OwnerOnly userId={supabaseUser.id}><Mira /></OwnerOnly></DeferredPage>;
  if (page === 'benefits') return <DeferredPage key={supabaseUser.id + page}><OwnerOnly userId={supabaseUser.id}><Benefits key={supabaseUser.id} /></OwnerOnly></DeferredPage>;
  if (page === 'home') return <DeferredPage key={supabaseUser.id + page}><HomeDashboard uid={supabaseUser.id} /></DeferredPage>;
  if (page === 'counters') return <DeferredPage key={supabaseUser.id + page}><Counters key={supabaseUser.id} /></DeferredPage>;
  if (page === 'yearly-goals') return <DeferredPage key={supabaseUser.id + page}><YearlyGoals key={supabaseUser.id} /></DeferredPage>;
  if (page === 'library') return <DeferredPage key={supabaseUser.id + page}><LibraryTracker key={supabaseUser.id} /></DeferredPage>;
  if (page === 'family-books') return <DeferredPage key={supabaseUser.id + page}><FamilyBooks key={supabaseUser.id} /></DeferredPage>;
  if (page === 'finglish') return <DeferredPage key={supabaseUser.id + page}><Finglish key={supabaseUser.id} /></DeferredPage>;
  if (page === 'piano') return <DeferredPage key={supabaseUser.id + page}><Piano key={supabaseUser.id} /></DeferredPage>;
  if (page === 'widgets') return <DeferredPage key={supabaseUser.id + page}><Widgets key={supabaseUser.id} /></DeferredPage>;
  if (page === 'usage') return <DeferredPage key={supabaseUser.id + page}><OwnerOnly userId={supabaseUser.id}><UsageReports /></OwnerOnly></DeferredPage>;
  if (page === 'message-bus') return <DeferredPage key={supabaseUser.id + page}><OwnerOnly userId={supabaseUser.id}><MessageBus /></OwnerOnly></DeferredPage>;
  if (page === 'external-accounts') return <DeferredPage key={supabaseUser.id + page}><OwnerOnly userId={supabaseUser.id}><ExternalAccounts /></OwnerOnly></DeferredPage>;
  if (page === 'connections') return <DeferredPage key={supabaseUser.id + page}><Connections key={supabaseUser.id} /></DeferredPage>;
  if (page === 'shopping') return <DeferredPage key={supabaseUser.id + page}><Shopping key={supabaseUser.id} /></DeferredPage>;
  if (page === 'meals') return <DeferredPage key={supabaseUser.id + page}><MealPlanner uid={supabaseUser.id} /></DeferredPage>;
  if (page === 'planner') return <DeferredPage key={supabaseUser.id + page}><FamilyPlanner uid={supabaseUser.id} /></DeferredPage>;
  if (page === 'studio') return <DeferredPage key={supabaseUser.id + page}><Studio key={supabaseUser.id + pathname} /></DeferredPage>;
  if (page === 'reminders') return <DeferredPage key={supabaseUser.id + page}><Reminders key={supabaseUser.id} /></DeferredPage>;
  if (page === 'rentals') return <DeferredPage key={supabaseUser.id + page}><Rentals key={supabaseUser.id} /></DeferredPage>;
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
    // Admin screens opt into in-place reads only. Keep drafts and one-time credentials intact.
    feedback: { vibrate: () => false, tick() {}, dispose() {} },
    enabled: () => !/^\/(studio\/(piano|widgets|finglish)|admin\/token-generator)\/?$/.test(window.location.pathname),
    refresh: () => {
      const refresh = new Event('olt-pull-refresh', { cancelable: true });
      if (window.dispatchEvent(refresh) && !window.location.pathname.startsWith('/admin/')) window.location.reload();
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
          </Route>
        </Route>
        <Route path="/parent/reminders" element={<Session page="reminders" />} />
        <Route path="/benefits" element={<Session page="benefits" />} />
        <Route path="/home" element={<Session page="home" />} />
        <Route path="/counters" element={<Session page="counters" />} />
        <Route path="/2027-goals" element={<Session page="yearly-goals" />} />
        <Route path="/library" element={<Session page="library" />} />
        <Route path="/family-books" element={<Navigate to="/studio/family-books" replace />} />
        <Route path="/studio/family-books" element={<Session page="family-books" />} />
        <Route path="/studio/finglish" element={<Session page="finglish" />} />
        <Route path="/studio/piano" element={<Session page="piano" />} />
        <Route path="/studio/mira" element={<Session page="mira" />} />
        <Route path="/studio/list" element={<Session page="shopping" />} />
        <Route path="/studio/widgets" element={<Session page="widgets" />} />
        <Route path="/admin/usage" element={<Session page="usage" />} />
        <Route path="/admin/message-bus" element={<Session page="message-bus" />} />
        <Route path="/admin/external-accounts" element={<Session page="external-accounts" />} />
        <Route path="/admin/connections" element={<Session page="connections" />} />
        <Route path="/studio/connections" element={<Navigate to="/admin/connections" replace />} />
        <Route path="/admin/token-generator" element={<Navigate to="/admin/connections#worker" replace />} />
        <Route path="/studio/meal-planner" element={<Session page="meals" />} />
        <Route path="/studio/family-os" element={<Session page="planner" />} />
        <Route path="/studio/:id" element={<Session page="studio" />} />
        <Route path="/rentals/*" element={<Session page="rentals" />} />
        <Route path="/login" element={<Session page="login" />} />
        <Route path="/dice" element={<AuthProvider><DeferredPage><DiceRoller /></DeferredPage></AuthProvider>} />
        <Route path="/" element={<AuthProvider><Home /></AuthProvider>} />
        <Route path="/apps" element={<AuthProvider><AllApps /></AuthProvider>} />
        <Route path="*" element={<Navigate to="/apps/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
