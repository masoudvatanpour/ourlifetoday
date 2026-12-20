import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../lib/AuthContext';

export default function SignOut() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  async function leave() {
    setSigningOut(true);
    setSignOutError(false);
    try { await signOut(); navigate('/apps/', { replace: true }); }
    catch { setSignOutError(true); }
    finally { setSigningOut(false); }
  }

  return (
    <div>
      <button className="olt-quiet" type="button" disabled={signingOut} onClick={leave}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
      {signOutError && <p role="alert" className="mt-4 text-red-800">Sign-out didn’t finish. Please try again.</p>}
    </div>
  );
}
