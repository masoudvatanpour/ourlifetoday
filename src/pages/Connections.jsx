import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';
import { useAuth } from '../lib/AuthContext';
import IntegrationOverview from '../components/IntegrationOverview';

export default function Connections() {
  const {supabaseUser} = useAuth();
  return <>
    <header className="entry-bar"><Brand/><div className="flex gap-2 items-center"><a href="/apps/">← All apps</a><SignOut/></div></header>
    <main className="content connection-center">
      <header className="page-head"><div><h1>Connection center</h1><p>Access, usage and expiry for your agents and devices.</p></div></header>
      <IntegrationOverview accountId={supabaseUser.id}/>
      <footer className="connection-footer"><p>Signing out keeps pairings active. Server-managed OpenAI keys are never shown here.</p><a href="/privacy/">Privacy &amp; help</a></footer>
    </main>
  </>;
}
