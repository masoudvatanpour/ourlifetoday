import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import AppHeader from './AppHeader';

export default function BackButton({ profiles = false }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  function back() {
    logout();
    navigate('/goals', { replace: true });
  }
  return (
    <AppHeader title="Family Goals" signOut={!profiles}
      extra={profiles && <button className="olt-quiet" onClick={back}><ArrowLeft aria-hidden />Profiles</button>} />
  );
}
