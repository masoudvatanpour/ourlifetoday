import { useLocation } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { returnRoute } from '../lib/returnRoute';
import { useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import { AppGarden } from '../components/Brand';

export default function Login() {
  const location = useLocation();
  const destination = returnRoute(location.state?.from ?? new URLSearchParams(location.search).get('next'));
  const { signInWithGoogle, authConfigured } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState(false);

  const startSignIn = async () => {
    setSigningIn(true);
    setSignInError(false);
    try {
      try { sessionStorage.setItem('olt_return', destination); } catch { /* Optional. */ }
      const { error } = await signInWithGoogle();
      if (error) throw error;
    } catch {
      setSignInError(true);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <>
    <AppHeader home />
    <main className="login">
      <div className="login-panel panel">
        <AppGarden />
        <section>
          <h1>{destination.startsWith('/rentals') ? 'Sign in to Rental Brain' :
            destination.startsWith('/parent/reminders') ? 'Sign in to Reminders' :
            destination === '/admin/connections' ? 'Sign in to Connection center' :
            destination.startsWith('/admin/') ? 'Sign in to continue' :
            ['/studio/family-books','/studio/classic-stories'].includes(destination) ? 'Sign in to Family Storybooks' :
            destination === '/studio/widgets' ? 'Sign in to iPhone widgets' :
            destination.startsWith('/studio/') ? 'Sign in to continue' :
            destination === '/benefits' ? 'Sign in to continue' :
            destination.startsWith('/home') ? 'Sign in to Home Dashboard' :
            destination === '/counters' ? 'Sign in to Counters' :
            destination.startsWith('/2027-goals') ? 'Sign in to Yearly Goals' :
            destination === '/library' ? 'Sign in to Library Tracker' :
            destination === '/workout/' ? 'Sign in to Workouts' :
            destination === '/apps/' ? 'Welcome back' : 'Sign in to Family Goals'}</h1>
          <p>{destination.startsWith('/rentals') ? 'Use the Google account linked to your rental portfolio.' :
            destination === '/admin/connections' ? 'Use your own Google account to manage your private connections.' :
            destination.startsWith('/admin/') ? 'Use your Google account to continue.' :
            destination === '/studio/widgets' ? 'Use your Google account to set up your private widgets.' :
            destination === '/workout/' ? 'Use your Google account to open your training plan.' :
            destination === '/benefits' ? 'Use your Google account to continue.' :
            destination === '/counters' ? 'Use your Google account to access your private daily counters.' :
            destination.startsWith('/2027-goals') ? 'Use your Google account to access your private yearly goals.' :
            destination === '/library' ? 'Use your Google account to open your private library tracker.' :
            ['/studio/family-books','/studio/classic-stories'].includes(destination) ? 'Use your family Google account to open your private bookshelf.' :
            destination === '/apps/' ? 'Sign in to open your private apps.' : 'Use your family Google account to continue.'}</p>

          <p className="sign-in-note">Google shares your email and profile with Supabase to sign you in.
            Anyone using this login shares its saved apps and records. <a href="/privacy/#sign-in">How sign-in works</a></p>
          <button
            onClick={startSignIn}
            disabled={!authConfigured || signingIn}
            className="google"
          >
            <svg aria-hidden="true" className="w-6 h-6 flex-shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span className="text-lg font-bold text-gray-700">{signingIn ? 'Opening Google…' : 'Sign in with Google'}</span>
          </button>

          {!authConfigured && <p role="alert" className="mt-4 text-red-800">Sign-in is not configured for this deployment.</p>}
          {signInError && <p role="alert" className="mt-4 text-red-800">Google sign-in couldn’t start. Please try again.</p>}
        </section>
      </div>
    </main>
    </>
  );
}
