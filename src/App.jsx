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
  if (dataError) return <><BackButton /><LoadError message="We couldn’t load your family’s data. Nothing was reset." retry={retryData} /></>;
  return dataReady ? <Outlet /> : <Spinner />;
}

function Workspace({ parent = false }) {
  const { currentKid, isParent } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  if (parent ? !isParent : !currentKid) return <Navigate to={parent ? '/parent/login' : '/goals'} replace />;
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
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/game" element={<ArcadeRedirect />} />
        <Route element={<Session family />}>
          <Route path="/goals" element={<KidPicker />} />
          <Route path="/pin/:kidId" element={<PinEntry />} />
          <Route path="/parent/login" element={<ParentLogin />} />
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
            <Route path="/parent/reminders" element={<Reminders />} />
          </Route>
        </Route>
        <Route path="*" element={<Session />} />
      </Routes>
    </BrowserRouter>
  );
}
