import { Link } from 'react-router-dom';
import { ArrowRight, KeyRound } from 'lucide-react';
import { getKids } from '../lib/storage';
import { getTheme } from '../lib/themes';
import BackButton from '../components/BackButton';

export default function KidPicker() {
  const kids = getKids();
  return (
    <>
      <BackButton />
      <main className="content profiles">
        <header className="page-head">
          <div><h1>Who’s checking in?</h1><p>Choose your profile to see today’s goals.</p></div>
          <Link className="primary" to="/parent/login"><KeyRound size={18} />Parent settings</Link>
        </header>
        <div className="profile-grid">
          {kids.map(kid => (
            <Link key={kid.id} to={`/pin/${kid.id}`} className="panel profile">
              <span className={getTheme(kid.color).bgLight} aria-hidden>{kid.avatar}</span>
              <strong>{kid.name}</strong>
              <small>Open my goals <ArrowRight size={16} /></small>
            </Link>
          ))}
        </div>
        {!kids.length && <p className="panel p-6">Open parent settings to add your first child.</p>}
      </main>
    </>
  );
}
