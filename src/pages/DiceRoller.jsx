import { useEffect, useRef, useState } from 'react';
import AppHeader from '../components/AppHeader';
import Button from '../components/ui/Button';
import {
  DEFAULT_COUNT, DEFAULT_SIDES, DIE_SIDES, FLICKER_AT, MAX_DICE, MIN_DICE, TOSS_MS, TOSS_STAGGER_MS,
  allDiceHeld, calloutsFor, createDice, emptyTally, formatTally, recordTally,
  releaseAll, resizeDice, rollDice, rollFace, toggleHold, tossMotion, totalOf,
} from '../lib/dice';
import './DiceRoller.css';

const PIPS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const POLY = {
  4: {
    outline: '50,7 93,89 7,89',
    facets: [
      { points: '50,7 50,58 7,89', fill: '#f4efe4' },
      { points: '50,7 93,89 50,58', fill: '#e4efe6' },
      { points: '7,89 50,58 93,89', fill: '#d7e4d8' },
    ],
    shine: '46,18 58,42 42,40',
  },
  8: {
    outline: '50,5 95,50 50,95 5,50',
    facets: [
      { points: '50,5 95,50 50,50', fill: '#f7f2e8' },
      { points: '50,5 5,50 50,50', fill: '#e8f0e6' },
      { points: '5,50 50,95 50,50', fill: '#d5e3d6' },
      { points: '95,50 50,95 50,50', fill: '#cfe0d2' },
    ],
    shine: '50,14 62,38 50,34',
  },
  10: {
    outline: '50,5 91,36 76,93 24,93 9,36',
    facets: [
      { points: '50,5 91,36 50,48', fill: '#f6f1e6' },
      { points: '50,5 9,36 50,48', fill: '#e7f0e6' },
      { points: '9,36 24,93 50,62', fill: '#d4e2d5' },
      { points: '91,36 76,93 50,62', fill: '#cddccf' },
      { points: '24,93 76,93 50,62', fill: '#c3d5c6' },
    ],
    shine: '46,16 60,34 44,32',
  },
  12: {
    outline: '50,5 90,27 90,73 50,95 10,73 10,27',
    facets: [
      { points: '50,5 90,27 50,38 10,27', fill: '#f6f1e6' },
      { points: '10,27 50,38 50,62 10,73', fill: '#e4eee3' },
      { points: '90,27 90,73 50,62 50,38', fill: '#d5e3d6' },
      { points: '10,73 50,62 90,73 50,95', fill: '#c8d9cb' },
    ],
    shine: '44,16 62,30 46,32',
  },
  20: {
    outline: '50,5 93,27 93,73 50,95 7,73 7,27',
    facets: [
      { points: '50,5 93,27 50,40 7,27', fill: '#f7f2e8' },
      { points: '7,27 50,40 28,62 7,73', fill: '#e6efe5' },
      { points: '93,27 93,73 72,62 50,40', fill: '#d6e4d7' },
      { points: '7,73 28,62 50,78 50,95', fill: '#cddccf' },
      { points: '93,73 50,95 50,78 72,62', fill: '#c3d5c6' },
      { points: '28,62 50,40 72,62 50,78', fill: '#eef4ea' },
    ],
    shine: '46,14 64,30 48,32',
  },
  100: {
    outline: '50,6 78,18 94,50 78,82 50,94 22,82 6,50 22,18',
    facets: [
      { points: '50,6 78,18 50,50 22,18', fill: '#f6f1e6' },
      { points: '78,18 94,50 50,50', fill: '#e5efe4' },
      { points: '94,50 78,82 50,50', fill: '#d4e2d5' },
      { points: '78,82 50,94 50,50', fill: '#c9d9cb' },
      { points: '50,94 22,82 50,50', fill: '#c3d5c6' },
      { points: '22,82 6,50 50,50', fill: '#d7e4d8' },
      { points: '6,50 22,18 50,50', fill: '#eaf1e8' },
    ],
    shine: '46,16 62,28 48,32',
  },
};

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function DieFace({ sides, value }) {
  if (sides === 6) {
    return (
      <span className="pip-grid" aria-hidden="true">
        {Array.from({ length: 9 }, (_, index) => (
          <span key={index}>
            {PIPS[value]?.includes(index) ? <i className={'pip' + (value === 1 ? ' accent' : '')} /> : null}
          </span>
        ))}
      </span>
    );
  }
  const shape = POLY[sides];
  return (
    <svg className="poly-face" viewBox="0 0 100 100" aria-hidden="true">
      <polygon className="poly-body" points={shape.outline} />
      {shape.facets.map(facet => (
        <polygon key={facet.points} points={facet.points} fill={facet.fill} />
      ))}
      <polygon className="poly-shine" points={shape.shine} />
      <polygon className="poly-edge" points={shape.outline} />
      <text x="50" y="54" textAnchor="middle" dominantBaseline="middle" fontSize={sides === 100 ? 22 : 28}>{value}</text>
    </svg>
  );
}

export default function DiceRoller() {
  const [sides, setSides] = useState(DEFAULT_SIDES);
  const [count, setCount] = useState(DEFAULT_COUNT);
  const [dice, setDice] = useState(() => createDice(DEFAULT_COUNT, DEFAULT_SIDES));
  const [rolled, setRolled] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [tally, setTally] = useState(emptyTally);
  const [toss, setToss] = useState(() => dice.map(() => ({ delay: 0, spin: 1, tilt: 0 })));
  const [tossNonce, setTossNonce] = useState(0);
  const [resultNonce, setResultNonce] = useState(0);
  const timers = useRef([]);
  const diceRef = useRef(dice);
  const sidesRef = useRef(sides);
  const rollButtonRef = useRef(null);
  diceRef.current = dice;
  sidesRef.current = sides;
  const heldCount = dice.filter(die => die.held).length;
  const locked = allDiceHeld(dice);
  const total = totalOf(dice);
  const callouts = rolled ? calloutsFor(sides, dice.map(die => die.value)) : [];
  const tallyLabel = formatTally(tally);

  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  function clearTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  function finishRoll(nextDice) {
    setDice(nextDice);
    setTally(previous => recordTally(previous, totalOf(nextDice)));
    setRolled(true);
    setRolling(false);
    setResultNonce(value => value + 1);
  }

  function roll() {
    if (allDiceHeld(diceRef.current)) return;
    clearTimers();
    const reduceMotion = prefersReducedMotion();
    if (reduceMotion) {
      setToss(diceRef.current.map(() => ({ delay: 0, spin: 1, tilt: 0 })));
      finishRoll(rollDice(diceRef.current, sidesRef.current));
      return;
    }
    try { navigator.vibrate?.(12); } catch { /* optional haptics */ }
    const nextToss = diceRef.current.map(die => die.held ? { delay: 0, spin: 1, tilt: 0 } : tossMotion());
    setToss(nextToss);
    setTossNonce(value => value + 1);
    setRolling(true);
    const flicker = () => {
      setDice(current => current.map(die => die.held ? die : { ...die, value: rollFace(sidesRef.current) }));
    };
    flicker();
    FLICKER_AT.forEach(delay => {
      timers.current.push(setTimeout(flicker, delay));
    });
    timers.current.push(setTimeout(() => finishRoll(rollDice(diceRef.current, sidesRef.current)), TOSS_MS + TOSS_STAGGER_MS));
  }

  useEffect(() => {
    function onKey(event) {
      if (event.defaultPrevented || event.repeat) return;
      if (event.code !== 'Space' && event.key !== ' ') return;
      const target = event.target;
      if (target?.closest?.('button, a, input, select, textarea, summary, [contenteditable="true"]')) return;
      event.preventDefault();
      roll();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function changeCount(next) {
    if (rolling || next === count) return;
    setCount(next);
    setDice(current => resizeDice(current, next, sides));
    setRolled(false);
    setTally(emptyTally());
  }

  function changeSides(next) {
    if (rolling || next === sides) return;
    setSides(next);
    setDice(createDice(count, next));
    setRolled(false);
    setTally(emptyTally());
  }

  function onTrayClick(event) {
    if (event.target.closest('button, a')) return;
    roll();
  }

  return <>
    <AppHeader title="Dice Roller" signOut={false} />
    <main className="content dice-page">
      <header className="page-head dice-head">
        <div>
          <h1>Dice Roller</h1>
          <p className="dice-hint">Space to roll · Tap a die to hold</p>
        </div>
      </header>

      <section className="panel dice-stage" aria-label="Dice table" onClick={onTrayClick}>
        <div className="dice-tray" data-count={count} style={{ '--die-count': count }}>
          {dice.map((die, index) => {
            const motion = toss[index] || { delay: 0, spin: 1, tilt: 0 };
            return (
              <button
                key={index}
                type="button"
                className={'die ' + (sides === 6 ? 'd6' : 'poly') + (die.held ? ' held' : '') + (rolling && !die.held ? ' rolling toss-' + (tossNonce % 2) : '')}
                style={{
                  '--die-tilt': motion.tilt + 'deg',
                  '--die-spin': motion.spin,
                  '--die-delay': motion.delay + 'ms',
                }}
                aria-pressed={die.held}
                aria-disabled={rolling}
                aria-label={(die.held ? 'Held die ' : 'Die ') + (index + 1) + ' of ' + dice.length + ', showing ' + die.value + (die.held ? '. Activate to release.' : '. Activate to hold.')}
                onClick={event => {
                  event.stopPropagation();
                  if (!rolling) setDice(current => toggleHold(current, index));
                }}
              >
                <DieFace sides={sides} value={die.value} />
                {die.held ? <span className="die-held-flag">Held</span> : null}
              </button>
            );
          })}
        </div>

        <div className={'dice-result' + (rolled ? ' is-live' : '')} key={resultNonce}>
          {rolled ? <>
            <p className="dice-total" aria-live="polite">{total}</p>
            <p className={'dice-breakdown' + (count > 1 ? '' : ' is-placeholder')} aria-hidden={count > 1 ? undefined : true}>
              {count > 1 ? dice.map(die => die.value).join(' + ') : '\u00a0'}
            </p>
            {callouts.length > 0 && (
              <p className="dice-callouts">
                {callouts.map(note => <span key={note} className="dice-callout">{note}</span>)}
              </p>
            )}
          </> : <p className="dice-ready" role="status">Ready to roll.</p>}
          {tally.rolls >= 1 && (
            <p className="dice-tally">
              <span>{tallyLabel}</span>
              <button type="button" className="dice-tally-reset" onClick={event => {
                event.stopPropagation();
                setTally(emptyTally());
                rollButtonRef.current?.focus();
              }}>
                Reset
              </button>
            </p>
          )}
        </div>
      </section>

      <div className="dice-actions">
        <Button ref={rollButtonRef} className="dice-roll" onClick={roll} disabled={locked}>
          {locked ? 'All dice held' : 'Roll'}
        </Button>
        <div className="dice-release-slot">
          {heldCount > 0 && (
            <Button
              variant="quiet"
              className={'dice-release' + (locked ? ' is-needed' : '')}
              onClick={() => { if (!rolling) setDice(current => releaseAll(current)); }}
              aria-disabled={rolling}
            >
              Release all
            </Button>
          )}
        </div>
      </div>

      <section className="dice-dock" aria-label="Dice setup">
        <fieldset className="dice-fieldset">
          <legend>Count</legend>
          <div className="dice-choice-row" role="group" aria-label="Number of dice">
            {Array.from({ length: MAX_DICE - MIN_DICE + 1 }, (_, index) => {
              const value = MIN_DICE + index;
              return (
                <button key={value} type="button" className="dice-choice" aria-pressed={count === value}
                  aria-label={value === 1 ? '1 die' : value + ' dice'}
                  disabled={rolling} onClick={() => changeCount(value)}>
                  {value}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="dice-fieldset">
          <legend>Type</legend>
          <div className="dice-choice-row" role="group" aria-label="Die type">
            {DIE_SIDES.map(value => (
              <button key={value} type="button" className="dice-choice" aria-pressed={sides === value}
                disabled={rolling} onClick={() => changeSides(value)}>
                d{value}
              </button>
            ))}
          </div>
        </fieldset>
      </section>

      <footer className="site-links">
        <a href="/privacy/">Privacy &amp; help</a>
      </footer>
    </main>
  </>;
}
