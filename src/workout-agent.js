import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { workout } from './lib/agentApps.js';

async function mount() {
  // The static workout page doesn't go through Vite's HTML pipeline.
  if (import.meta.env.DEV) {
    const runtime = '/@react-refresh';
    const { injectIntoGlobalHook } = await import(/* @vite-ignore */ runtime);
    injectIntoGlobalHook(window);
    window.$RefreshReg$ = () => {};
    window.$RefreshSig$ = () => type => type;
  }
  const root = createRoot(document.getElementById('workout-agent'));
  const { default: AgentPanel } = await import('./components/AgentPanel.jsx');
  function update() {
    const view = window.workoutView();
    if (!view) return;
    const app = workout(view.day, view.select, view.available);
    root.render(createElement(AgentPanel, { app }));
  }
  window.addEventListener('workout-change', update);
  update();
}
mount();
