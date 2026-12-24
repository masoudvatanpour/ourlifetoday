import { useEffect, useRef, useState } from 'react';

const CONFETTI_COLORS = ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff', '#5f27cd', '#00d2d3', '#ff9f43'];
const CONFETTI_COUNT = 60;

function ConfettiPiece({ color, style }) {
  return (
    <div
      className="absolute w-3 h-3 rounded-sm pointer-events-none animate-confetti-fall"
      style={{ backgroundColor: color, top: '-20px', ...style }}
    />
  );
}

export default function CelebrationModal({ show, onClose, title, subtitle, reward }) {
  const [pieces, setPieces] = useState([]);
  const dialog = useRef(null);

  useEffect(() => {
    if (show && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [show]);

  useEffect(() => {
    if (!show) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      setPieces([]);
      return;
    }
    const newPieces = Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
      id: i,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      left: `${Math.random() * 100}%`,
      duration: `${1.5 + Math.random() * 2}s`,
      delay: `${Math.random() * 0.8}s`,
    }));
    setPieces(newPieces);
  }, [show]);

  if (!show) return null;

  return (
    <dialog ref={dialog} aria-labelledby="olt-celebrate-title" onCancel={(event) => { event.preventDefault(); onClose(); }} className="m-auto bg-transparent max-w-[calc(100%-2rem)] backdrop:bg-black/50 backdrop:backdrop-blur-sm">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        {pieces.map((p) => (
          <ConfettiPiece
            key={p.id}
            color={p.color}
            style={{
              left: p.left,
              animationName: 'confettiFall',
              animationDuration: p.duration,
              animationDelay: p.delay,
              animationFillMode: 'forwards',
              animationTimingFunction: 'linear',
            }}
          />
        ))}
      </div>

      <div className="relative bg-white rounded-3xl p-8 text-center shadow-2xl animate-bounce-in max-w-sm w-full">
        <div className="text-7xl mb-4 animate-star-burst">{reward?.icon || '🌟'}</div>
        <h2 id="olt-celebrate-title" className="text-3xl font-black text-gray-800 mb-2">{title}</h2>
        {subtitle && <p className="text-lg text-gray-500 mb-6">{subtitle}</p>}

        <button
          onClick={onClose}
          className="primary w-full py-4 text-xl"
        >
          Awesome! 🎉
        </button>
      </div>
    </dialog>
  );
}
