import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { promptFor } from '../lib/agentApps';
import styles from './AgentPanel.css?inline';

const agents = { ai: 'AI', codex: 'Codex', muse: 'Muse' };
const day = 86400000;

export default function AgentPanel({ app }) {
  const dialog = useRef();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [agent, setAgent] = useState('ai');
  useEffect(() => {
    const listener = supabase?.auth.onAuthStateChange((_, session) => setUser(session?.user?.id ?? null));
    return () => listener?.data.subscription.unsubscribe();
  }, []);
  return <>
    <style>{styles}</style>
    <button className="ask-launch" onClick={() => { setOpen(true); dialog.current.showModal(); }}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M21 11a9 9 0 0 1-9 9H4l1.4-3.6A9 9 0 1 1 21 11Z"/><path d="M8 11h2m1 0h2m1 0h2"/>
      </svg>Ask
    </button>
    <dialog ref={dialog} className="ask-box" aria-label="Ask an agent" onClose={() => setOpen(false)}>
      <header><h2>Ask about this page</h2><button aria-label="Close" onClick={() => dialog.current.close()}>×</button></header>
      {open && <>
        <div className="ask-switch">{Object.entries(agents).map(([id,label]) =>
          <button key={id} aria-pressed={agent === id} onClick={() => setAgent(id)}>{label}</button>)}</div>
        {agent === 'ai' ? <DirectAsk key={[user,app.id].join('/')} {...{ app, user }} /> : <Inbox key={[user,agent,app.id].join('/')} {...{ app, user, agent }} />}
      </>}
    </dialog>
  </>;
}

function Inbox({ app, user, agent }) {
  const [connection, setConnection] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [share, setShare] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const [revision, setRevision] = useState(0);
  const name = agents[agent];
  const refresh = () => setRevision(n => n + 1);

  async function account(op, args = {}) {
    const { data, error } = await supabase.rpc('agent_account', {
      op, target: app.id, assistant: agent, args: { account: user, connection: connection?.id, ...args },
    });
    if (error) throw error;
    return data;
  }

  useEffect(() => {
    if (!user) return;
    let stopped = false, timer, count = 0;
    async function read() {
      try {
        const status = await account('status');
        if (stopped) return;
        setConnection(status);
        if (!status.active) return setMessages([]);
        const result = await supabase.from('agent_requests')
          .select('id,question,answer,action,decision,created_at')
          .eq('app',app.id).eq('agent',agent).order('created_at',{ ascending:false }).limit(10);
        if (result.error) throw result.error;
        if (stopped) return;
        setMessages(result.data);
        // Only poll while waiting, for at most a few minutes per open panel.
        if (count++ < 12 && result.data.some(pending)) {
          timer = setTimeout(() => { if (!document.hidden) read(); }, Math.min(30000, 3000 * count));
        }
      } catch {
        if (!stopped) setError('Couldn’t load the inbox. Check the connection or try again.');
      }
    }
    read();
    return () => { stopped = true; clearTimeout(timer); };
  }, [revision, user, agent, app.id]);

  async function change(op, args, done) {
    setBusy(true);
    setError('');
    try {
      const result = await account(op,args);
      if (result) done?.();
    } catch (e) {
      setError(e.message === 'daily limit reached' ? 'Daily limit reached. Try again tomorrow.' :
        'Couldn’t confirm that change. Refresh the inbox before trying again.');
    } finally {
      refresh();
      setBusy(false);
    }
  }

  async function copy() {
    const prompt = promptFor(app, question, share);
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(prompt);
    } catch {
      setError('Clipboard access unavailable. Select the question and context to copy manually.');
    }
  }

  return <>
    <label className="ask-question">Your question
      <textarea maxLength="1000" rows="3" value={question} placeholder={app.example}
        onChange={e => setQuestion(e.target.value)} />
    </label>
    <label><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} /> Include {app.title}</label>
    {share && <details><summary>Preview shared context</summary><p>{app.context}</p></details>}
    {connection?.active && <button className="ask-send" disabled={busy || !question.trim()}
      onClick={() => change('ask', { question: question.trim(), context: share ? app.context : null }, () => setQuestion(''))}>
      Send to {name}</button>}
    {agent === 'codex' && <div className="ask-row">
      <button disabled={!question.trim()} onClick={copy}>Copy for ChatGPT</button>
      {copied && copied === promptFor(app,question,share) &&
        <a href="https://chatgpt.com/" target="_blank" rel="noreferrer">Open ChatGPT & paste ↗</a>}
    </div>}
    {!user && <p><a href="/login">Sign in</a> for replies in this app.</p>}
    {error && <p role="alert">{error}</p>}
    {user && <div className="ask-row"><strong>Inbox</strong>
      <button disabled={busy} onClick={() => { setError(''); refresh(); }}>Refresh</button></div>}
    {connection?.active && <div aria-live="polite">
      {!messages.length && <p>Replies appear here when {name} checks in.</p>}
      {messages.map(m => {
        const action = Object.hasOwn(app.actions,m.action) && app.actions[m.action];
        const expired = Date.now() - Date.parse(m.created_at) >= day;
        const decide = decision => change('decide', { id:m.id, decision }, decision === 'accepted' ? action.run : null);
        return <article key={m.id}>
          <small>{new Date(m.created_at).toLocaleString()}</small>
          {m.question && <p><b>You</b> · {m.question}</p>}
          <p><b>{name}</b> · {m.answer || (pending(m) ? 'Waiting for a reply…' : 'Request expired')}</p>
          {m.action && (m.decision || expired ? <small>Suggestion {m.decision || 'expired'}</small> :
            <div className="ask-row">
              {action && <button disabled={busy} onClick={() => decide('accepted')}>{action.label}</button>}
              <button disabled={busy} onClick={() => decide('declined')}>Decline</button>
            </div>)}
        </article>;
      })}
    </div>}
    {connection?.id ? <details><summary>{name} · {connection.active ? 'Connection settings' : 'Expired'}</summary>
      <p>{connection.actions ? 'Replies and suggestions' : 'Replies only'} · Expires {new Date(connection.expires).toLocaleDateString()}</p>
      <button disabled={busy} onClick={() => {
        if (confirm('Revoke this connection and erase its inbox?')) change('disconnect');
      }}>Disconnect and erase inbox</button>
    </details> : connection && <details>
      <summary>Connect {name} for in-app replies</summary>
      <p>Only pair your own trusted worker. It can read new questions and shared context for this app for 30 days. Never paste a secret token.</p>
      <a href="https://github.com/masoudvatanpour/ourlifetoday/blob/main/docs/agent-bridge.md" target="_blank" rel="noreferrer">Worker setup guide ↗</a>
      <form onSubmit={e => {
        e.preventDefault();
        const values = new FormData(e.currentTarget);
        change('connect',{ fingerprint:values.get('fingerprint'), actions:values.has('actions') });
      }}>
        <input name="fingerprint" required pattern="[a-f0-9]{64}" maxLength="64" autoComplete="off"
          aria-label="Worker fingerprint" placeholder="64-character worker fingerprint" />
        <label><input name="actions" type="checkbox" /> Allow navigation suggestions for review</label>
        <button disabled={busy}>Connect {name}</button>
      </form>
    </details>}
  </>;
}

function pending(message) {
  return !message.answer && Date.now() - Date.parse(message.created_at) < day;
}

function DirectAsk({ app, user }) {
  const [question, setQuestion] = useState('');
  const [share, setShare] = useState(true);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  async function ask(e) {
    e.preventDefault();
    if (!user || busy || !question.trim()) return;
    setBusy(true); setAnswer(''); setError('');
    try {
      const {data, error: invokeError} = await supabase.functions.invoke('olt-ask', {
        body: {app: app.id, question: question.trim(), context: share ? app.context : null}
      });
      if (invokeError) {
        let detail;
        try { detail = await invokeError.context?.json(); } catch {}
        throw new Error(detail?.error || 'Could not reach the AI service.');
      }
      if (!data?.answer) throw new Error('No answer returned.');
      setAnswer(data.answer);
    } catch (e) { setError(e.message || 'Could not get an answer.'); }
    finally { setBusy(false); }
  }
  return <form onSubmit={ask}>
    <label className="ask-question">Your question
      <textarea maxLength="1000" rows="3" value={question} placeholder={app.example}
        onChange={e => setQuestion(e.target.value)} />
    </label>
    <label><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} /> Include {app.title}</label>
    {share && <details><summary>Preview shared context</summary><p>{app.context}</p></details>}
    {!user ? <p><a href="/login">Sign in</a> to ask AI.</p> :
      <button className="ask-send" disabled={busy || !question.trim()}>{busy ? 'Getting answer…' : 'Ask AI'}</button>}
    <div aria-live="polite">
      {error && <p role="alert">{error}</p>}
      {answer && <article><strong>AI answer</strong><p style={{whiteSpace:'pre-wrap'}}>{answer}</p></article>}
    </div>
    <small>AI uses the OpenAI API; limited to 30 requests per UTC day for authorized accounts.</small>
  </form>;
}
