import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';

const kids = [
  ['/today', '☀️', 'Today'], ['/history', '🗓️', 'History'], ['/dashboard', '📊', 'Stats'],
  ['/report', '💡', 'Report'], ['/rewards', '⭐', 'Rewards'],
];
const parents = [
  ['/parent', '🏠', 'Home'], ['/parent/school', '🎒', 'School'],
  ['/parent/kids', '👧', 'Kids'], ['/parent/goals', '✅', 'Goals'],
  ['/parent/report', '📊', 'Reports'], ['/parent/reminders', '🔔', 'Reminders'],
];

export default function NavBar() {
  const { pathname } = useLocation();
  const { currentKid, isParent, logout } = useAuth();
  const parentView = isParent && parents.some(([path]) => pathname === path);
  const kidView = currentKid && kids.some(([path]) => pathname === path);
  if (!parentView && !kidView) return null;
  return (
    <nav className="olt-dock" aria-label={parentView ? 'Parent navigation' : 'Kid navigation'}>
      <div className="olt-dock-inner">
        {(parentView ? parents : kids).map(([path, icon, label]) => (
          <NavLink className="olt-dock-link" key={path} to={path} end>
            <span aria-hidden="true">{icon}</span><span>{label}</span>
          </NavLink>
        ))}
        {kidView && <a className="olt-dock-link" href="/games/"><span aria-hidden="true">🎮</span><span>Games</span></a>}
        <button type="button" className="olt-dock-link" onClick={logout}>
          <span aria-hidden="true">🚪</span><span>Exit</span>
        </button>
      </div>
    </nav>
  );
}
