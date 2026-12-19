import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../lib/notifications';

export default function NotificationBadge({ userId }) {
  const { snapshot, error } = useNotifications(userId);
  const count = snapshot?.notification_count;
  const label = error ? 'Notifications unavailable' :
    count == null ? 'Notifications, loading' : snapshot.partial ? `Notifications, at least ${count} (workout import unavailable)` : `Notifications, ${count} open`;
  return <Link to="/notifications" className="olt-quiet" aria-label={label} title={label}>
    <Bell aria-hidden size={19} />
    {count > 0 && <span className="notification-count" aria-hidden>{count > 99 ? '99+' : count}{snapshot.partial && count<=99 ? '+' : ''}</span>}
    {(error || snapshot?.partial) && <span aria-hidden>!</span>}
  </Link>;
}
