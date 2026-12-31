import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { Brand } from './Brand';
import { AppMenu } from './DirectoryHeader';

export default function AppHeader({ title = 'Our Life Today', home = false, extra = null }) {
  const { supabaseUser, loading } = useAuth();
  return (
    <header className="entry-bar app-header">
      <Brand title={title} home={home} />
      <Link className="olt-quiet apps-return" to="/apps/" replace={home} reloadDocument={!home}>
        <ArrowLeft aria-hidden />Back to All Apps
      </Link>
      <AppMenu key={supabaseUser?.id ?? 'guest'} user={supabaseUser}
        sessionLoading={loading} extra={extra} home={home} />
    </header>
  );
}
