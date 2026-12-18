import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Editor({ title, children, busy, error, onCancel, onSave }) {
  const dialog = useRef(null);
  const message = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    node.querySelector('input')?.focus();
    return () => node.close();
  }, []);
  useEffect(() => { if (error) message.current?.scrollIntoView({ block: 'nearest' }); }, [error]);

  return (
    <dialog ref={dialog} className="editor" aria-labelledby="edit-title"
      onCancel={e => { e.preventDefault(); if (!busy) onCancel(); }}>
      <header>
        <h2 id="edit-title">{title}</h2>
        <button disabled={busy} aria-label="Close" onClick={onCancel}><X /></button>
      </header>
      <fieldset disabled={busy} className="space-y-4 p-5">
        {error && <p ref={message} role="alert" className="rounded-lg p-3 bg-red-50 text-red-800">{error}</p>}
        {children}
      </fieldset>
      <footer>
        <button disabled={busy} className="olt-quiet" onClick={onCancel}>Cancel</button>
        <button disabled={busy} className="primary" onClick={onSave}>{busy ? 'Saving…' : 'Save'}</button>
      </footer>
    </dialog>
  );
}
