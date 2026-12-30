import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function InfoPopup({ title, children }) {
  const dialog = useRef(null);
  const label = useId();
  return <>
    <button type="button" className="olt-info" aria-label={title} aria-haspopup="dialog"
      onClick={event => {
        event.stopPropagation();
        dialog.current.showModal();
        dialog.current.scrollTop = 0;
      }} />
    {createPortal(
      <dialog className="olt-info-popup" ref={dialog} aria-labelledby={label}
        onKeyDown={event => event.stopPropagation()}
        onClick={event => {
          event.stopPropagation();
          if (event.target === event.currentTarget) dialog.current.close();
        }}>
        <div>
          <div className="olt-info-head">
            <strong id={label}>{title}</strong>
            <button className="olt-info-close" type="button" aria-label="Close information"
              onClick={() => dialog.current.close()}>×</button>
          </div>
          {children}
        </div>
      </dialog>, document.body)}
  </>;
}
