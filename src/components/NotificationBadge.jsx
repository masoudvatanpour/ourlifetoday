import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../lib/notifications';

export default function NotificationBadge({ userId }) {
  const { snapshot, error }=useNotifications(userId);
  const unavailable=error||snapshot?.partial;
  const count=unavailable?null:snapshot?.notification_count;
  const label=unavailable?'Notifications — count not current':count==null?'Notifications — checking':count+' open notifications';
  return <Link to="/notifications" className="olt-quiet notification-bell" aria-label={label} title={label}>
    <Bell size={20} aria-hidden />
    {count>0 && <span className="notification-count" aria-hidden>{count>99?'99+':count}</span>}
    {unavailable && <span className="notification-count warning" aria-hidden>!</span>}
  </Link>;
}
