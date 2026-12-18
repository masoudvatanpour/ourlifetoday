import { sections } from './apps.js';

export const directory = {
  id: 'directory', title: 'All apps',
  context: sections.map(s => s.apps.map(a => a.title).join(', ')).join('\n'),
  example: 'Which app can help me plan dinner?',
  actions: {
    open_workout: { label: 'Open Today’s Workout', run: () => location.assign('/workout/') },
    open_goals: { label: 'Open Family Goals', run: () => location.assign('/goals') },
  },
};

// Use only the public workout fields. No location, URL parameters or browser storage.
export function workout(day, select, available) {
  const lines = day ? [day.date, ...(day.parts || []).flatMap(part => [
    [part.kind, part.name, part.cap].filter(Boolean).join(' · '),
    ...(part.movements || []).map(m => [m.name, m.total, m.note,
      m.scaled && ['Scaled', m.scaled.name, m.scaled.total].filter(Boolean).join(' ')
    ].filter(Boolean).join(' · ')),
  ])] : ['Workout history'];
  const action = (label, tab) => available(tab) ? { label, run: () => select(tab) } : null;
  return {
    id: 'workout', title: day ? 'Workout · ' + day.dateLabel : 'Workout history',
    context: lines.join('\n').slice(0, 1000),
    example: 'How should I pace this workout?',
    actions: {
      show_today: action('Show today', 0),
      show_tomorrow: action('Show tomorrow', 1),
      show_history: action('Show history', 'history'),
    },
  };
}

export function promptFor(app, question, share) {
  return [question.trim(), share && app.title, share && app.context].filter(Boolean).join('\n\n');
}
