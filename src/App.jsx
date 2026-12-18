import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthContext';
import BackButton from './components/BackButton';
import NavBar from './components/NavBar';
import AllApps from './pages/AllApps';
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
import Reminders from './pages/Reminders';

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

function Session({ family = false }) {
  return <AuthProvider loadFamily={family}><SessionContent family={family} /></AuthProvider>;
}

function SessionContent({ family }) {
  const { supabaseUser, loading, dataReady, sessionError, dataError, retrySession, retryData } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Spinner />;
  if (sessionError) return <LoadError message="We couldn’t check your sign-in. Try again in a moment." retry={retrySession} />;
  if (!supabaseUser) return pathname === '/login' ? <Login /> : <Navigate to="/login" replace />;
  if (!family) return pathname === '/apps/' ? <AllApps /> : <Navigate to="/apps/" replace />;
  return (
    <>
      <BackButton />
      {dataError ? <LoadError message="We couldn’t load your family’s data. Nothing was reset." retry={retryData} />
        : dataReady ? <Outlet /> : <Spinner />}
      <NavBar />
    </>
  );
}

function RequireKid() {
  const { currentKid } = useAuth();
  return currentKid ? <div className="olt-workspace olt-kid-space"><Outlet /></div> : <Navigate to="/goals" replace />;
}

function RequireParent() {
  const { isParent } = useAuth();
  return isParent ? <div className="olt-workspace olt-parent-space"><Outlet /></div> : <Navigate to="/parent/login" replace />;
}

function ArcadeRedirect() {
  useEffect(() => { window.location.replace('/games/'); }, []);
  return <main className="olt-empty"><a className="olt-arcade-link" href="/games/">Open the Arcade</a></main>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/game" element={<ArcadeRedirect />} />
        <Route element={<Session family />}>
          <Route path="/goals" element={<KidPicker />} />
          <Route path="/pin/:kidId" element={<PinEntry />} />
          <Route path="/parent/login" element={<ParentLogin />} />
          <Route element={<RequireKid />}>
            <Route path="/today" element={<Today />} />
            <Route path="/history" element={<History />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/report" element={<Report />} />
            <Route path="/rewards" element={<Rewards />} />
          </Route>
          <Route element={<RequireParent />}>
            <Route path="/parent" element={<ParentHome />} />
            <Route path="/parent/kids" element={<ParentKids />} />
            <Route path="/parent/goals" element={<ParentGoals />} />
            <Route path="/parent/report" element={<ParentReport />} />
            <Route path="/parent/school" element={<SchoolWeek />} />
            <Route path="/parent/reminders" element={<Reminders />} />
          </Route>
        </Route>
        <Route path="*" element={<Session />} />
      </Routes>
    </BrowserRouter>
  );
}
