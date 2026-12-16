import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';

export default function Login() {
  const { signInWithGoogle, authConfigured, supabaseUser } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState(false);

  if (supabaseUser) return <Navigate to="/" replace />;

  const startSignIn = async () => {
    setSigningIn(true);
    setSignInError(false);
    try {
      const { error } = await signInWithGoogle();
      if (error) throw error;
    } catch {
      setSignInError(true);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm text-center">
        <div className="text-8xl mb-4">🌟</div>
        <h1 className="text-4xl font-black text-gray-800 mb-2">Our Life Today</h1>
        <p className="text-gray-500 text-lg mb-10">Track goals, earn rewards, and have fun!</p>

        <button
          onClick={startSignIn}
          disabled={!authConfigured || signingIn}
          className="w-full flex items-center justify-center gap-3 bg-white border-2 border-gray-200 rounded-2xl py-4 px-6 shadow-md hover:shadow-lg active:scale-95 transition-all disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg className="w-6 h-6 flex-shrink-0" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          <span className="text-lg font-bold text-gray-700">{signingIn ? 'Opening Google…' : 'Sign in with Google'}</span>
        </button>

        {!authConfigured && <p role="alert" className="mt-4 text-red-800">Sign-in is not configured for this deployment.</p>}
        {signInError && <p role="alert" className="mt-4 text-red-800">Google sign-in couldn’t start. Please try again.</p>}
        <p className="text-gray-400 text-sm mt-8">
          Your kids' data is saved to your account and works on any device.
        </p>
      </div>
    </div>
  );
}
