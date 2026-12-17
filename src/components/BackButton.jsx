import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';

function destination(path) {
  if (path === '/parent' || path === '/parent/login' || path === '/today' || path.startsWith('/pin/')) {
    return ['/goals', 'profiles'];
  }
  if (path.startsWith('/parent/')) return ['/parent', 'Parent Dashboard'];
  if (['/history', '/dashboard', '/report', '/rewards'].includes(path)) return ['/today', 'Today'];
  return ['/apps/', 'apps'];
}

export default function BackButton() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logout, dataReady } = useAuth();
  const [to, label] = destination(dataReady ? pathname.replace(/\/+$/, '') : '/');

  function goBack() {
    // Returning to the picker must lock the active profile again.
    if (to === '/goals') logout();
    navigate(to, { replace: true });
  }

  return (
    <div className="olt-back-bar">
      {to === '/apps/' ? (
        <a className="olt-back" href={to}>← Back to apps</a>
      ) : (
        <button type="button" className="olt-back" onClick={goBack}>← Back to {label}</button>
      )}
    </div>
  );
}
