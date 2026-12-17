import BackButton from '../components/BackButton';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { getKids } from '../lib/storage';
import { getTheme } from '../lib/themes';
import { Brand } from '../components/Brand';

export default function KidPicker() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const kids = getKids();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  async function leave() {
    setSigningOut(true);
    setSignOutError(false);
    try { await signOut(); }
    catch { setSignOutError(true); }
    finally { setSigningOut(false); }
  }

  return (
    <main className="olt-entry olt-family">
      <div className="olt-entry-top">
        <Brand />
        <BackButton to="/apps/" />
        <button className="olt-quiet" type="button" disabled={signingOut} onClick={leave}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
      </div>
      {signOutError && <p role="alert" className="mt-4 text-red-800">Sign-out didn’t finish. Please try again.</p>}
      <section className="olt-family-intro">
        <p className="olt-kicker">YOUR FAMILY SPACE</p>
        <h1>Who’s checking in?</h1>
        <p>Pick your buddy to see today’s goals.</p>
      </section>
      <div className="olt-family-grid">
        {kids.map((kid) => (
          <button type="button" key={kid.id} onClick={() => navigate(`/pin/${kid.id}`)}
             className={`olt-profile ${getTheme(kid.color).bgLight}`}>
            <span className="olt-profile-buddy" aria-hidden="true">{kid.avatar}</span>
            <strong>{kid.name}</strong>
            <span className="olt-profile-action">Open my goals</span>
          </button>
        ))}
        {!kids.length && <div className="olt-empty"><span aria-hidden="true">🌱</span><h2>Let’s make it yours</h2><p>Grown-ups can add the first kid in Parent Settings.</p></div>}
      </div>
      <div className="olt-family-actions">
        <button className="olt-action" type="button" onClick={() => navigate('/parent/login')}>🔑 Parent Settings</button>
        <a className="olt-arcade-link" href="/games/">🎮 Play in the Arcade</a>
      </div>
    </main>
  );
}
