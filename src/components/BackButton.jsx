import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { Brand } from './Brand';
import SignOut from './SignOut';

export default function BackButton({ profiles = false }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  function back() {
    logout();
    navigate('/goals', { replace: true });
  }
  return (
    <header className="entry-bar">
      <Brand title="Family Goals" />
      <div className="flex gap-3 items-center">
        {profiles ? <button onClick={back}><ArrowLeft />Profiles</button> :
          <Link to="/apps/"><ArrowLeft />All apps</Link>}
        {profiles && <Link to="/apps/"><ArrowLeft />All apps</Link>}
        {!profiles && <SignOut />}
      </div>
    </header>
  );
}
