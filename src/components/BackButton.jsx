import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';

export default function BackButton({ to, children }) {
  const navigate = useNavigate();
  const { logout } = useAuth();

  if (to === '/apps/') {
    return <a className="olt-quiet" href={to}>← Back to apps</a>;
  }

  function goBack() {
    // Returning to the picker must lock the active profile again.
    if (to === '/') logout();
    navigate(to, { replace: true });
  }

  return (
    <button type="button" className="olt-back" onClick={goBack}>
      ← Back{children && ` to ${children}`}
    </button>
  );
}
