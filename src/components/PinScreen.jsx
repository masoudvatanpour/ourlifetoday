import { Brand } from './Brand';
import PinPad from './PinPad';

export default function PinScreen({ title, avatar, prompt, theme, onSubmit, children }) {
  return (
    <main className="olt-entry olt-family olt-pin">
      <div className="olt-entry-top">
        <Brand />
      </div>
      <section className={`olt-pin-card ${theme?.bgLight ?? 'bg-violet-50'}`}>
        <span className="olt-profile-buddy" aria-hidden="true">{avatar}</span>
        <h1>{title}</h1>
        <p>{prompt}</p>
        {children}
        <PinPad onSubmit={onSubmit} primaryColor={theme?.primaryHex} />
      </section>
    </main>
  );
}
