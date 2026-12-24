import { ArrowLeft } from 'lucide-react';
import { Brand } from './Brand';
import SignOut from './SignOut';

export default function AppHeader({
  title = 'Our Life Today',
  backHref = '/apps/',
  backLabel = 'All apps',
  signOut = true,
  extra = null,
  brand = true,
}) {
  return (
    <header className="entry-bar">
      {brand ? <Brand title={title} /> : <span />}
      <div className="flex items-center gap-2">
        {extra}
        <a className="olt-quiet" href={backHref}><ArrowLeft aria-hidden />{backLabel}</a>
        {signOut && <SignOut />}
      </div>
    </header>
  );
}
