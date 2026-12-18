import { useCallback, useEffect, useRef, useState } from 'react';

const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

export default function PinPad({ onSubmit, primaryColor = '#164e3d' }) {
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [rejected, setRejected] = useState(false);
  const entered = useRef('');
  const busy = useRef(false);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  const handleDigit = useCallback(async (digit) => {
    if (busy.current) return;
    setRejected(false);
    const value = (entered.current += digit);
    setPin(value);
    if (value.length !== 4) return;
    busy.current = true;
    setSubmitting(true);
    let accepted = false;
    try { accepted = await onSubmit(value); } catch { /* clear digits so the user can retry */ }
    if (!active.current || accepted) return;
    busy.current = false;
    entered.current = '';
    setPin('');
    setSubmitting(false);
    setRejected(true);
  }, [onSubmit]);

  const handleDelete = useCallback(() => {
    if (busy.current) return;
    entered.current = entered.current.slice(0, -1);
    setPin(entered.current);
    setRejected(false);
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.target?.matches?.('input,textarea,select,[contenteditable]')) return;
      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        handleDigit(event.key);
      } else if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault();
        handleDelete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleDigit, handleDelete]);

  return (
    <div className="olt-pad">
      <p className={rejected ? 'text-red-700 text-sm' : 'sr-only'} role="status">{rejected ? 'PIN not accepted. Try again.' : `${pin.length} of 4 digits entered`}</p>
      <div className="olt-pad-status" aria-hidden="true" style={{ color: primaryColor }}>
        {[0, 1, 2, 3].map((i) => <span key={i} className="olt-pad-dot" style={{ background: i < pin.length ? 'currentColor' : 'transparent' }} />)}
      </div>
      <div className="olt-pad-keys" aria-label="PIN keypad">
        {digits.map((d, i) => d === '' ? <span key={i} /> : (
          <button key={i} type="button" disabled={submitting} aria-label={d === '⌫' ? 'Delete digit' : undefined}
            onClick={() => d === '⌫' ? handleDelete() : handleDigit(d)} className="olt-pad-key">{d}</button>
        ))}
      </div>
    </div>
  );
}
