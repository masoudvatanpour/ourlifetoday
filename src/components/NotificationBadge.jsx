import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../lib/notifications';

export default function NotificationBadge({ userId }) {
  const { snapshot, error } = useNotifications(userId);
  const count = snapshot?.attention_count;
  const label = error ? 'Notifications unavailable' :
    count == null ? 'Notifications, loading' : `Notifications, ${count} need attention`;
  return <Link to="/notifications" className="olt-quiet" aria-label={label} title={label}>
    <Bell aria-hidden size={19} />
    {count > 0 && <span className="notification-count" aria-hidden>{count > 99 ? '99+' : count}</span>}
    {error && <span aria-hidden>!</span>}
  </Link>;
}
