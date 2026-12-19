import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { promptFor } from '../lib/agentApps';
import styles from './AgentPanel.css?inline';

const agents = { codex: 'Codex', muse: 'Muse', ai: 'OpenAI API' };
const day = 86400000;

export default function AgentPanel({ app }) {
  const dialog = useRef();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState(null);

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
      {open && <Composer key={[user,app.id].join('/')} app={app} user={user} />}
    </dialog>
  </>;
}

function Composer({ app, user }) {
  const [agent, setAgent] = useState('codex');
  const [question, setQuestion] = useState('');
  const [share, setShare] = useState(true);
  const [history, setHistory] = useState(false);
  const [saveHistory, setSaveHistory] = useState(true);
  const props = { app, user, question, share, setQuestion };
  if (history) return <AnswerHistory onBack={() => setHistory(false)} />;
  return <>
    <div className="ask-switch" role="group" aria-label="Destination">
      {Object.entries(agents).map(([id,label]) =>
        <button key={id} aria-pressed={agent === id} onClick={() => setAgent(id)}>{label}</button>)}
    </div>
    {user && <button className="history-link" onClick={() => setHistory(true)}>History · OpenAI</button>}
    <label className="ask-question">Your question
      <textarea maxLength="1000" rows="3" value={question} placeholder={app.example}
        onChange={e => setQuestion(e.target.value)} />
    </label>
    <label><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} /> Include {app.title}</label>
    {share && <details><summary>Preview shared context</summary><p>{app.context}</p></details>}
    {!user ? <p><a href="/login">Sign in</a> to send a question.</p> :
      agent === 'ai' ? <DirectAsk {...props} saveHistory={saveHistory} setSaveHistory={setSaveHistory} /> : <Inbox key={agent} agent={agent} {...props} />}
  </>;
}

function Inbox({ app, user, agent, question, share, setQuestion }) {
  const [connection, setConnection] = useState(null);
  const [messages, setMessages] = useState([]);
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
    <p role="status">{connection?.active
      ? 'Paired. Your question goes to the ' + name + ' inbox for this app. Replies arrive when your worker checks in.'
      : connection?.id ? 'Pairing expired. Disconnect the old worker below before pairing again.'
      : connection ? 'Pair your ' + name + ' worker for this app to enable sending. Nothing has been sent.'
      : error ? 'Connection unavailable.' : 'Checking connection…'}</p>
    <button className="ask-send" disabled={!connection?.active || busy || !question.trim()}
      onClick={() => change('ask', { question: question.trim(), context: share ? app.context : null }, () => setQuestion(current => current === question ? '' : current))}>
      Send to {name}</button>
    {connection?.id ? <details><summary>{name} · {connection.active ? 'Connection settings' : 'Expired'}</summary>
      <p>{connection.actions ? 'Replies and suggestions' : 'Replies only'} · Expires {new Date(connection.expires).toLocaleDateString()}</p>
      <button disabled={busy} onClick={() => {
        if (confirm('Revoke this connection and erase its inbox?')) change('disconnect');
      }}>Disconnect and erase inbox</button>
    </details> : connection && <details className="pair-worker">
      <summary>Set up {name}</summary>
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
    {agent === 'codex' && <div className="ask-row">
      <button disabled={!question.trim()} onClick={copy}>Copy for ChatGPT</button>
      {copied && copied === promptFor(app,question,share) &&
        <a href="https://chatgpt.com/" target="_blank" rel="noreferrer">Open ChatGPT & paste ↗</a>}
    </div>}
    {error && <p role="alert">{error}</p>}
    {connection?.active && <div className="ask-row"><strong>Inbox</strong>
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
    {!connection?.active && <button className="ask-retry" disabled={busy}
      onClick={() => { setError(''); refresh(); }}>Check connection again</button>}
  </>;
}

function pending(message) {
  return !message.answer && Date.now() - Date.parse(message.created_at) < day;
}

function DirectAsk({ app, question, share, saveHistory, setSaveHistory }) {
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  async function ask(e) {
    e.preventDefault();
    if (busy || !question.trim()) return;
    setBusy(true); setNotice(''); setAnswer(''); setError('');
    try {
      const {data, error: invokeError} = await supabase.functions.invoke('olt-ask', {
        body: {app: app.id, saveHistory, question: question.trim(), context: share ? app.context : null}
      });
      if (invokeError) {
        let detail;
        try { detail = await invokeError.context?.json(); } catch {}
        throw new Error(detail?.error || 'Could not reach the OpenAI service.');
      }
      if (!data?.answer) throw new Error('No answer returned.');
      setAnswer(data.answer);
      setNotice(!saveHistory ? 'History off for this answer.' : data.saved
        ? 'Saved to History.' : 'Couldn’t confirm the save. Copy this answer before closing.');
    } catch (e) { setError(e.message || 'Could not get an answer.'); }
    finally { setBusy(false); }
  }
  return <form onSubmit={ask}>
    <p>Send directly to OpenAI using the site’s API credits. This is separate from Codex and Muse.</p>
    <label><input type="checkbox" checked={saveHistory} disabled={busy}
      onChange={event => setSaveHistory(event.target.checked)} /> Save to history</label>
    <small>Anyone using this account can see saved questions and answers.</small>
    <button className="ask-send" disabled={busy || !question.trim()}>{busy ? 'Getting answer…' : 'Send to OpenAI'}</button>
    <div aria-live="polite">
      {error && <p role="alert">{error}</p>}
      {answer && <article><strong>OpenAI answer</strong><small>{notice}</small><p style={{whiteSpace:'pre-wrap'}}>{answer}</p></article>}
    </div>
    <small>Studio allows 30 API attempts per UTC day across questions and shopping drafts. Failed provider requests count too.</small>
  </form>;
}

function AnswerHistory({ onBack }) {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(0);
  const [revision, reload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const size = 10;
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    supabase.from('studio_answers').select('id,created_at,app,question,answer')
      .order('created_at',{ascending:false}).order('id',{ascending:false})
      .range(page*size, (page+1)*size).then(result => {
        if (!active) return;
        setRows(result.data || []);
        if (result.error) setError('Couldn’t load history.');
        else if (!result.data.length && page) setPage(page-1);
        setLoading(false);
      });
    return () => { active = false; };
  }, [page, revision]);

  async function remove(id) {
    if (!confirm('Delete this question and answer from your account history?')) return;
    setLoading(true);
    const result = await supabase.from('studio_answers').delete().eq('id',id).select('id').single();
    if (result.error) {
      setError('Couldn’t confirm deletion. Refresh history to check.');
      setLoading(false);
    } else reload(value => value+1);
  }

  return <>
    <div className="ask-row"><strong>OpenAI history</strong>
      <button autoFocus onClick={onBack}>Back to Ask</button></div>
    <small>All apps and Workouts · Newest first</small>
    {error && <p role="alert">{error} <button onClick={() => reload(value => value+1)}>Refresh</button></p>}
    {loading ? <p role="status">Loading history…</p> : <>
      {!rows.length && !error && <p>No saved answers yet.</p>}
      {rows.slice(0,size).map(row => <details key={row.id}>
        <summary>{row.question}<small>{row.app === 'workout' ? 'Workout' : 'All apps'} · {new Date(row.created_at).toLocaleString()}</small></summary>
        <p>{row.answer}</p>
        <button className="history-delete" onClick={() => remove(row.id)}>Delete entry</button>
      </details>)}
      <div className="ask-row">
        {page > 0 && <button onClick={() => setPage(page-1)}>Newer</button>}
        {rows.length > size && <button onClick={() => setPage(page+1)}>Older</button>}
      </div>
    </>}
  </>;
}
