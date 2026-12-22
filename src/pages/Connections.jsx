import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';
import { useAuth } from '../lib/AuthContext';
import IntegrationOverview from '../components/IntegrationOverview';

export default function Connections() {
  const {supabaseUser} = useAuth();
  return <>
    <header className="entry-bar"><Brand/><div className="flex gap-2 items-center"><a href="/apps/">← All apps</a><SignOut/></div></header>
    <main className="content connection-center" style={{maxWidth:800}}>
      <header className="page-head"><div><h1>Connection center</h1><p>Manage the agents and devices connected to your account.</p></div></header>
      <IntegrationOverview accountId={supabaseUser.id}/>
      <p className="text-sm text-gray-500">Signing out does not revoke connections. The site’s server-managed OpenAI API key is not a personal pairing token and is never exposed here.</p>
      <a className="underline text-sm" href="/privacy/">Privacy &amp; help</a>
    </main>
  </>;
}
