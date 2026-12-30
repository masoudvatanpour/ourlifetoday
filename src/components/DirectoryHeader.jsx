import NotificationBell from './NotificationBell';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { isStudioOwner } from '../lib/studioOwner';
import { ArrowLeft, CalendarDays, Menu, X, Smartphone, ShieldCheck, BarChart3, Cable, Activity } from 'lucide-react';
import { Brand } from './Brand';
import SignOut from './SignOut';
import './DirectoryHeader.css';

import { groupLabels } from '../lib/directoryCatalog';

export default function DirectoryHeader({ onCategoryChange, filtered, ...props }) {
  return (
    <header className={filtered ? "entry-bar directory-header app-header" : "entry-bar directory-header"}>
      <Brand home onHome={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        onCategoryChange('All apps');
      }} />
      {filtered && <button type="button" className="olt-quiet apps-return" onClick={() => onCategoryChange('All apps')}>
        <ArrowLeft aria-hidden />Back to All Apps
      </button>}
      <AppMenu {...props} onCategoryChange={onCategoryChange} />
    </header>
  );
}

export function AppMenu({ filters = [], current, onCategoryChange, user, sessionLoading,
  adminApps = [], canUseDaybook, onDaybook, extra, home = false }) {
  const [open, setOpen] = useState(() => !!onCategoryChange && location.hash === '#account');
  const region = useRef(null);
  const trigger = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event) {
      if (!region.current?.contains(event.target)) setOpen(false);
    }
    function dismissEscape(event) {
      if (event.key !== 'Escape' || region.current?.querySelector('dialog[open]')) return;
      event.stopPropagation();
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

  useEffect(() => {
    if (onCategoryChange && !open && location.hash === '#account') {
      history.replaceState(history.state, '', location.pathname + location.search);
    }
  }, [open, onCategoryChange]);

  const uid = user?.id;
  const [owner, setOwner] = useState(undefined);
  useEffect(() => {
    if (!open || !uid || onCategoryChange || owner !== undefined) return;
    const controller = new AbortController();
    isStudioOwner(uid, controller.signal).then(ok => {
      if (!controller.signal.aborted) setOwner(ok ? uid : null);
    }).catch(() => {});
    return () => controller.abort();
  }, [open, uid, onCategoryChange, owner]);

  function choose(label) {
    onCategoryChange(label);
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div ref={region} className="directory-menu-region">
      <button ref={trigger} className="olt-quiet directory-menu-toggle" type="button"
        aria-label={open ? 'Close app menu' : 'Open app menu'} aria-expanded={open} aria-controls={menuId}
        title={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(value => !value)}>
        {open ? <X aria-hidden /> : <Menu aria-hidden />}
      </button>
      <nav id={menuId} className="directory-menu panel" aria-label={onCategoryChange ? "App categories" : "App menu"} hidden={!open}>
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
        {extra}
        {user && onCategoryChange && <NotificationBell key={user.id} uid={user.id} />}
        {user && (onCategoryChange ? canUseDaybook : owner === user.id) &&
          <a className="directory-category" href="/apps/#daybook" onClick={onCategoryChange ? event => {
            event.preventDefault();
            setOpen(false);
            trigger.current?.focus();
            onDaybook();
          } : undefined}><CalendarDays aria-hidden />Daybook</a>}
        {sessionLoading ? <span role="status">Checking sign-in…</span>
          : !user && !home && <Link className="directory-category" to="/login">Sign in</Link>}
        {home && <a className="directory-category" href="/privacy/#sign-in">Sign-in help</a>}
        {user && <div className="directory-menu-account">
          {user.email && <p className="text-sm">{user.email}</p>}
          <SignOut />
        </div>}
      </nav>
    </div>
  );
}
