import { NavLink, useNavigate } from 'react-router-dom';
import { Award, Bell, Backpack, CalendarDays, ChartColumn, ClipboardList, Gamepad2,
  LayoutDashboard, LogOut, NotebookText, Sun, UsersRound } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { Brand } from './Brand';

const kids = [
  ['/today', Sun, 'Today'], ['/history', CalendarDays, 'History'], ['/dashboard', ChartColumn, 'Stats'],
  ['/report', NotebookText, 'Report'], ['/rewards', Award, 'Rewards'],
];
const parents = [
  ['/parent', LayoutDashboard, 'Home'], ['/parent/school', Backpack, 'School'],
  ['/parent/kids', UsersRound, 'Kids'], ['/parent/goals', ClipboardList, 'Goals'],
  ['/parent/report', ChartColumn, 'Reports'], ['/parent/reminders', Bell, 'Reminders'],
];

export default function NavBar({ parent }) {
  const { currentKid, logout } = useAuth();
  const navigate = useNavigate();
  function exit() {
    logout();
    navigate('/goals', { replace: true });
  }
  return (
    <nav className="rail goal-nav" aria-label={parent ? 'Parent navigation' : 'Kid navigation'}>
      <Brand title="Kids Goals" />
      <div className="rail-label">{parent ? 'Parent' : currentKid.name}</div>
      {(parent ? parents : kids).map(([path, Icon, label]) => (
        <NavLink className="nav-item" key={path} to={path} end>
          <Icon aria-hidden />{label}
        </NavLink>
      ))}
      {!parent && <a className="nav-item" href="/games/"><Gamepad2 aria-hidden />Games</a>}
      <button type="button" className="nav-item exit" onClick={exit}>
        <LogOut aria-hidden />Exit
      </button>
    </nav>
  );
}
