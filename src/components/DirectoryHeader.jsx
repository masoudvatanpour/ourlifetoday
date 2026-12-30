import NotificationBell from './NotificationBell';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, Smartphone, ShieldCheck, BarChart3, Cable, Activity } from 'lucide-react';
import AgentPanel from './AgentPanel';
import { directory } from '../lib/agentApps';
import { Brand } from './Brand';
import SignOut from './SignOut';
import './DirectoryHeader.css';

import { groupLabels } from '../lib/directoryCatalog';

export default function DirectoryHeader({ filters, current, onCategoryChange, user, sessionLoading, canAsk, adminApps=[] }) {
  const [open, setOpen] = useState(false);
  const region = useRef(null);
  const trigger = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event) {
      if (!region.current?.contains(event.target)) setOpen(false);
    }
    function dismissEscape(event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', dismissEscape);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', dismissEscape);
    };
  }, [open]);

  function choose(label) {
    onCategoryChange(label);
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <header className="entry-bar directory-header">
      <Brand home onHome={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        setOpen(false);
        onCategoryChange('All apps');
      }} />
      <div className="directory-header-actions">
        {user && <NotificationBell key={user.id} uid={user.id} />}
        {user
          ? canAsk && <AgentPanel app={directory} iconOnly />
          : sessionLoading ? <span role="status" className="text-sm">Checking sign-in…</span>
            : <Link className="olt-quiet" to="/login">Sign in</Link>}
        <div ref={region} className="directory-menu-region">
          <button ref={trigger} className="olt-quiet directory-menu-toggle" type="button"
            aria-label={open ? 'Close app menu' : 'Open app menu'} aria-expanded={open} aria-controls={menuId}
            title={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(value => !value)}>
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
          <nav id={menuId} className="directory-menu panel" aria-label="App categories" hidden={!open}>
            {filters.map(([label, Icon]) => (
              <button className="directory-category" type="button" key={label} aria-pressed={label === current}
                onClick={() => choose(label)}>
                <Icon aria-hidden />{groupLabels[label] || label}
              </button>
            ))}
            {user && adminApps.length>0 && <div className="directory-admin" role="group" aria-label="Admin">
              <h2>Admin</h2>
              {adminApps.map(({title,href})=><Link className="directory-category" key={href} to={href} onClick={()=>setOpen(false)}>
                {href==='/admin/external-accounts'?<Cable aria-hidden/>:href==='/admin/message-bus'?<Activity aria-hidden/>:href==='/admin/usage'?<BarChart3 aria-hidden/>:href==='/studio/widgets'?<Smartphone aria-hidden/>:<ShieldCheck aria-hidden/>}{title}
              </Link>)}
            </div>}
            {user && <div className="directory-menu-account">
              {user.email && <p className="text-sm">{user.email}</p>}
              <SignOut />
            </div>}
          </nav>
        </div>
      </div>
    </header>
  );
}
