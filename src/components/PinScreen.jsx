import { KeyRound } from 'lucide-react';
import BackButton from './BackButton';
import PinPad from './PinPad';

export default function PinScreen({ kid, onSubmit, children }) {
  return (
    <>
      <BackButton profiles />
      <main className="pin-screen">
        <div className="panel">
          <div className="pin-avatar" aria-hidden>{kid?.avatar || <KeyRound size={28} />}</div>
          <h1>{kid?.name || 'Parent access'}</h1>
          <p>Enter your 4-digit PIN</p>
          {children}
          <PinPad onSubmit={onSubmit} />
        </div>
      </main>
    </>
  );
}
