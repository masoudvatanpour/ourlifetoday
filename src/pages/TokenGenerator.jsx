import { useEffect, useState } from 'react';
import { Brand } from '../components/Brand';
import { generatePairingToken, PAIRING_APPS } from '../lib/pairingToken';

// Admin/Advanced: generate an Ask-bridge pairing token on this device.
// Client-side only — the token is never sent anywhere, stored, or logged.
// Fingerprint goes into the app's Ask → agent → Connect; the token itself
// goes only into that agent's secure vault page.
export default function TokenGenerator() {
  const [appId, setAppId] = useState('workout');
  const [agent, setAgent] = useState('Muse');
  const [pair, setPair] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState('');
  const app = PAIRING_APPS.find(a => a.id === appId);

  useEffect(() => {
    if (!pair) return;
    const forget = () => { setPair(null); setRevealed(false); };
    const timer = setTimeout(forget, 120000);
    window.addEventListener('pagehide', forget);
    return () => { clearTimeout(timer); window.removeEventListener('pagehide', forget); };
  }, [pair]);

  async function generate() {
    if (pair && !confirm('Generate a new pair? The current fingerprint/token will be forgotten. Do not do this after entering the fingerprint in the app.')) return;
    setPair(await generatePairingToken());
    setRevealed(false);
    setMessage('Generated on this device. This page forgets it after two minutes or when you leave.');
  }

  async function copy(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(label + ' copied.' + (label === 'Token' ? ' Clear your clipboard after setup.' : ''));
    } catch { setMessage('Clipboard unavailable. Use a browser that supports secure copying.'); }
  }

  return <>
    <header className="entry-bar"><Brand /><a href="/apps/">← All apps</a></header>
    <main className="content" style={{ maxWidth: 720 }}>
      <header className="page-head"><h1>Pairing token generator</h1></header>
      <section className="panel p-5 grid gap-4">
        <p>Admin tool for connecting an agent (Muse or Codex) to an app's Ask
          panel. The pair is generated locally in your browser — nothing is
          sent, stored, or logged.</p>
        <label className="grid gap-1"><span className="font-bold">App being paired</span>
          <select value={appId} onChange={e => setAppId(e.target.value)}>
            {PAIRING_APPS.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
          </select></label>
        <label className="grid gap-1"><span className="font-bold">Agent</span>
          <select value={agent} onChange={e => setAgent(e.target.value)}>
            <option>Muse</option><option>Codex</option>
          </select></label>
        <button className="primary" onClick={generate}>
          {pair ? 'Generate a new pair' : 'Generate pairing token'}</button>
        {pair && <>
          <p><strong>Generate once per pairing.</strong> Do not regenerate after
            entering the fingerprint — the token would no longer match.</p>
          <div className="grid gap-2">
            <h3 className="font-bold">1 · Fingerprint → {app.title}</h3>
            <p>Open <a href={app.href}>{app.title}</a>, then Ask → {agent} → Connect,
              and paste this fingerprint:</p>
            <code className="break-all">{pair.fingerprint}</code>
            <button className="olt-quiet" onClick={() => copy(pair.fingerprint, 'Fingerprint')}>
              Copy fingerprint</button>
          </div>
          <div className="grid gap-2">
            <h3 className="font-bold">2 · Token → {agent}'s secure vault only</h3>
            <p>Enter the token only on the secure vault page {agent} gave you.
              Never put it in chat, Supabase, a URL, or a project file.</p>
            {revealed
              ? <code className="break-all">{pair.token}</code>
              : <button className="olt-quiet" onClick={() => setRevealed(true)}>Reveal token</button>}
            <button className="primary" onClick={() => copy(pair.token, 'Token')}>Copy token</button>
            <button className="olt-quiet" onClick={() => { setPair(null); setRevealed(false); }}>
              Done — forget it now</button>
          </div>
        </>}
      </section>
      <p role="status" className="mt-4">{message}</p>
    </main>
  </>;
}
