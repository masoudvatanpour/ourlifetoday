import { useEffect, useRef, useState } from 'react';
import AppHeader from '../components/AppHeader';
import {
  DEFAULT_COUNT, DEFAULT_SIDES, DIE_SIDES, MAX_DICE, MIN_DICE,
  calloutsFor, createDice, describeRoll, historyEntry, pushHistory,
  releaseAll, resizeDice, rollDice, rollFace, sessionStats, toggleHold, totalOf,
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
  4: '50,8 92,88 8,88',
  8: '50,6 94,50 50,94 6,50',
  10: '50,6 90,38 74,92 26,92 10,38',
  12: '50,6 90,28 90,72 50,94 10,72 10,28',
  20: '50,6 93,28 93,72 50,94 7,72 7,28',
  100: '50,8 92,50 50,92 8,50',
};

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function DieFace({ sides, value }) {
  if (sides === 6) {
    return (
      <span className="pip-grid" aria-hidden="true">
        {Array.from({ length: 9 }, (_, index) => (
          <span key={index}>{PIPS[value]?.includes(index) ? <i className="pip" /> : null}</span>
        ))}
      </span>
    );
  }
  return (
    <svg className="poly-face" viewBox="0 0 100 100" aria-hidden="true">
      <polygon points={POLY[sides]} fill="#e7f1e1" stroke="#164e3d" strokeWidth="4" strokeLinejoin="round" />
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
  const [history, setHistory] = useState([]);
  const rollLock = useRef(false);
  const timers = useRef([]);
  const sequence = useRef(0);
  const heldCount = dice.filter(die => die.held).length;
  const total = totalOf(dice);
  const callouts = rolled ? calloutsFor(sides, dice.map(die => die.value)) : [];
  const stats = sessionStats(history);

  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  function clearTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  function finishRoll(nextDice) {
    sequence.current += 1;
    setDice(nextDice);
    setHistory(previous => pushHistory(previous, historyEntry({
      sides, dice: nextDice, id: 'roll-' + sequence.current,
    })));
    setRolled(true);
    setRolling(false);
    rollLock.current = false;
  }

  function roll() {
    if (rollLock.current) return;
    rollLock.current = true;
    setRolling(true);
    if (prefersReducedMotion()) {
      finishRoll(rollDice(dice, sides));
      return;
    }
    const flicker = () => {
      setDice(current => current.map(die => die.held ? die : { ...die, value: rollFace(sides) }));
    };
    flicker();
    timers.current.push(setTimeout(flicker, 90));
    timers.current.push(setTimeout(flicker, 180));
    timers.current.push(setTimeout(() => finishRoll(rollDice(dice, sides)), 420));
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
  }

  function changeSides(next) {
    if (rolling || next === sides) return;
    setSides(next);
    setDice(createDice(count, next));
    setRolled(false);
  }

  const countLabel = count === 1 ? '1 die' : count + ' dice';

  return <>
    <AppHeader title="Dice Roller" signOut={false} />
    <main className="content dice-page pb-12">
      <header className="page-head">
        <div>
          <h1>Dice Roller</h1>
          <p>Roll one die or several. Tap a die to hold it between rolls. Results stay on this page until you leave or clear them.</p>
        </div>
      </header>

      <section className="panel p-4 sm:p-5 dice-controls" aria-label="Dice setup">
        <fieldset className="dice-fieldset">
          <legend>How many dice</legend>
          <div className="dice-choice-row" role="group" aria-label="Number of dice">
            {Array.from({ length: MAX_DICE - MIN_DICE + 1 }, (_, index) => {
              const value = MIN_DICE + index;
              return (
                <button key={value} type="button" className="dice-choice" aria-pressed={count === value}
                  disabled={rolling} onClick={() => changeCount(value)}>
                  {value === 1 ? '1 die' : value + ' dice'}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="dice-fieldset">
          <legend>Die type</legend>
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

      <section className="panel dice-stage" aria-label="Dice table">
        <div className="dice-tray">
          {dice.map((die, index) => (
            <button key={index} type="button" className={'die ' + (sides === 6 ? 'd6' : 'poly') + (die.held ? ' held' : '') + (rolling && !die.held ? ' rolling' : '')}
              aria-pressed={die.held} disabled={rolling}
              aria-label={(die.held ? 'Held die ' : 'Die ') + (index + 1) + ' of ' + dice.length + ', showing ' + die.value + (die.held ? '. Activate to release.' : '. Activate to hold.')}
              onClick={() => !rolling && setDice(current => toggleHold(current, index))}>
              <DieFace sides={sides} value={die.value} />
              <span className="die-held-flag">{die.held ? 'Held' : '\u00a0'}</span>
            </button>
          ))}
        </div>

        <div className="dice-result">
          {rolled ? <>
            <p className="dice-ready">{countLabel} · d{sides}</p>
            <p className="dice-total" aria-live="polite">{total}</p>
            {count > 1 && <p className="dice-breakdown">{dice.map(die => die.value).join(' + ')}</p>}
            {callouts.length > 0 && <p className="dice-callouts">{callouts.join(' · ')}</p>}
          </> : <p className="dice-ready" role="status">Ready to roll {countLabel} · d{sides}.</p>}
        </div>

        <div className="dice-actions">
          <button type="button" className="primary" onClick={roll} disabled={rolling}>
            {rolling ? 'Rolling…' : 'Roll dice'}
          </button>
          {heldCount > 0 && (
            <button type="button" className="olt-quiet" onClick={() => setDice(current => releaseAll(current))} disabled={rolling}>
              Release all
            </button>
          )}
        </div>
        <p className="dice-hint"><span className="dice-hint-desktop">Press Space to roll. </span>Tap a die to hold or release it.</p>
      </section>

      <section className="panel dice-history" aria-labelledby="dice-history-title">
        <header>
          <h2 id="dice-history-title">Recent rolls</h2>
          <button type="button" className="olt-quiet" onClick={() => setHistory([])} disabled={!history.length}>
            Clear history
          </button>
        </header>
        <dl className="dice-stats">
          <div><dt>Rolls</dt><dd>{stats.rolls}</dd></div>
          <div><dt>Average</dt><dd>{stats.average ?? '—'}</dd></div>
          <div><dt>Highest</dt><dd>{stats.highest ?? '—'}</dd></div>
          <div><dt>Lowest</dt><dd>{stats.lowest ?? '—'}</dd></div>
        </dl>
        {history.length === 0
          ? <p className="dice-empty">No rolls yet this session.</p>
          : <ol>
            {history.map(entry => (
              <li key={entry.id}>
                <strong>Total {entry.total}</strong>
                <span>{describeRoll(entry)}</span>
              </li>
            ))}
          </ol>}
      </section>

      <footer className="site-links">
        <a href="/privacy/">Privacy &amp; help</a>
      </footer>
    </main>
  </>;
}
