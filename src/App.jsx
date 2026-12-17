import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthContext';
import BackButton from './components/BackButton';
import NavBar from './components/NavBar';
import Login from './pages/Login';
import KidPicker from './pages/KidPicker';
import PinEntry from './pages/PinEntry';
import Today from './pages/Today';
import History from './pages/History';
import Dashboard from './pages/Dashboard';
import Report from './pages/Report';
import Rewards from './pages/Rewards';
import ParentLogin from './pages/ParentLogin';
import ParentHome from './pages/ParentHome';
import ParentKids from './pages/ParentKids';
import ParentGoals from './pages/ParentGoals';
import ParentReport from './pages/ParentReport';
import SchoolWeek from './pages/SchoolWeek';

function Spinner() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50">
      <div className="text-6xl animate-spin">⭐</div>
      <p className="mt-4 text-lg font-semibold text-purple-600">Loading...</p>
    </div>
  );
}

function LoadError({ message, retry }) {
  return (
    <main className="min-h-screen grid place-content-center gap-4 px-6 text-center bg-indigo-50">
      <p role="alert" className="text-lg font-semibold text-gray-800">{message}</p>
      <button onClick={retry} className="mx-auto rounded-xl bg-indigo-700 px-5 py-3 text-white">
        Try again
      </button>
    </main>
  );
}

function RequireSupabaseAuth({ children }) {
  const { supabaseUser, loading, dataReady, sessionError, dataError, retrySession, retryData } = useAuth();
  if (loading) return <Spinner />;
  if (sessionError) return <LoadError message="We couldn’t check your sign-in. Try again in a moment." retry={retrySession} />;
  if (!supabaseUser) return <Navigate to="/login" replace />;
  if (dataError) return <LoadError message="We couldn’t load your family’s data. Nothing was reset." retry={retryData} />;
  if (!dataReady) return <Spinner />;
  return children;
}

function RequireKid({ children }) {
  const { currentKid } = useAuth();
  return <RequireSupabaseAuth>{currentKid ? children : <Navigate to="/" replace />}</RequireSupabaseAuth>;
}

function RequireParent({ children }) {
  const { isParent } = useAuth();
  return <RequireSupabaseAuth>{isParent ? children : <Navigate to="/parent/login" replace />}</RequireSupabaseAuth>;
}

function ArcadeRedirect() {
  useEffect(() => { window.location.replace('/games/'); }, []);
  return <main className="olt-empty"><a className="olt-arcade-link" href="/games/">Open the Arcade</a></main>;
}

function AppRoutes() {
  const { pathname } = useLocation();
  const kidPages = ['/today', '/history', '/dashboard', '/report', '/rewards'];
  const workspace = kidPages.includes(pathname) ? 'olt-workspace olt-kid-space'
    : ['/parent', '/parent/kids', '/parent/goals', '/parent/report', '/parent/school'].includes(pathname)
      ? 'olt-workspace olt-parent-space' : '';
  return (
    <div className={workspace}>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route path="/" element={<RequireSupabaseAuth><KidPicker /></RequireSupabaseAuth>} />
        <Route path="/pin/:kidId" element={<RequireSupabaseAuth><PinEntry /></RequireSupabaseAuth>} />

        <Route path="/today" element={<RequireKid><Today /></RequireKid>} />
        <Route path="/history" element={<RequireKid><History /></RequireKid>} />
        <Route path="/dashboard" element={<RequireKid><Dashboard /></RequireKid>} />
        <Route path="/report" element={<RequireKid><Report /></RequireKid>} />
        <Route path="/rewards" element={<RequireKid><Rewards /></RequireKid>} />
        <Route path="/game" element={<ArcadeRedirect />} />

        <Route path="/parent/login" element={<RequireSupabaseAuth><ParentLogin /></RequireSupabaseAuth>} />
        <Route path="/parent" element={<RequireParent><ParentHome /></RequireParent>} />
        <Route path="/parent/kids" element={<RequireParent><ParentKids /></RequireParent>} />
        <Route path="/parent/goals" element={<RequireParent><ParentGoals /></RequireParent>} />
        <Route path="/parent/report" element={<RequireParent><ParentReport /></RequireParent>} />
        <Route path="/parent/school" element={<RequireParent><SchoolWeek /></RequireParent>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <NavBar />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <BackButton />
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
