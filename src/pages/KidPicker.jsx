import SignOut from '../components/SignOut';
import { useNavigate } from 'react-router-dom';
import { getKids } from '../lib/storage';
import { getTheme } from '../lib/themes';
import { Brand } from '../components/Brand';

export default function KidPicker() {
  const navigate = useNavigate();
  const kids = getKids();
  return (
    <main className="olt-entry olt-family">
      <div className="olt-entry-top"><Brand /><SignOut /></div>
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
      </div>
    </main>
  );
}
