(() => {
  const root = document.documentElement;
  const player = document.querySelector('#player');
  const mode = new URLSearchParams(location.search).get('mode');
  if (player && (mode === 'free' || mode === 'timed')) root.dataset.game = 'memory';

  // WebKit can pan the outer page even when the iframe has no scroll range.
  function preventPan(event) {
    if (event.touches.length > 1) return;
    if (event.cancelable && !event.target.closest('input, textarea, #recap-content, #setup')) {
      event.preventDefault();
    }
  }
  const touchOptions = { passive: false, capture: true };

  if (player && !root.dataset.game) {
    const categories = document.querySelector('.category-jump');
    document.addEventListener('click', e => {
      if (!e.target.closest('.category-jump summary')) categories.open = false;
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && categories.open) {
        categories.open = false;
        categories.querySelector('summary').focus();
      }
    });
    let catalogY = 0, launcher;

    // Keep the catalog mounted so closing a game preserves its scroll position.
    function launch(url, title, trigger) {
      launcher = trigger;
      catalogY = window.scrollY;
      document.body.style.top = -catalogY + 'px';
      root.classList.add('playing');
      document.addEventListener('touchmove', preventPan, touchOptions);
      const frame = document.createElement('iframe');
      frame.title = title;
      frame.src = url;
      // A table selection loads a new document inside the same player.
      frame.addEventListener('load', () => {
        frame.contentDocument?.addEventListener('keydown', event => {
          if (event.key === 'Escape') closeGame(event);
        }, true);
        frame.focus();
      });
      player.append(frame);
      player.showModal();
      // Browsers may deny fullscreen. The dialog still fills the viewport.
      root.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
    }

    document.querySelectorAll('a.collection-card').forEach(card => {
      card.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        launch(card.href, card.querySelector('h3').textContent, card);
      });
    });
    player.addEventListener('cancel', closeGame);
    player.querySelector('.exit-game').addEventListener('click', closeGame);
    function closeGame(event) {
      event.preventDefault();
      if (!player.open) return;
      player.querySelector('iframe')?.remove();
      player.close();
      document.removeEventListener('touchmove', preventPan, touchOptions);
      root.classList.remove('playing');
      document.body.style.removeProperty('top');
      window.scrollTo({ top: catalogY, behavior: 'instant' });
      if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
      launcher?.focus({ preventScroll: true });
    }
    return;
  }

  document.addEventListener('touchmove', preventPan, touchOptions);
  const stage = document.querySelector('body > main, body > .wrap');
  if (window.frameElement?.closest('#player')) {
    root.classList.add('embedded');
  }

  // Fit the actual content again when a game changes screens or rotates.
  const observer = new ResizeObserver(() => {
    // Splendor setup and table stay in viewport pixels so mobile controls keep a 44px hit target.
    if (root.dataset.game === 'splendor') {
      stage.style.transform = '';
      return;
    }
    const scale = Math.min(1.35, document.body.clientHeight / stage.offsetHeight,
      document.body.clientWidth / stage.offsetWidth);
    stage.style.transform = 'scale(' + scale + ')';
  });
  observer.observe(document.body);
  observer.observe(stage);
})();

// Short, non-interactive victory cue. The game retains focus and owns replay.
window.celebrate = (title = '') => {
  const game = document.documentElement.dataset.game;
  const flower = game === 'garden';
  const space = ['orbit','lander','prism','pinball'].includes(game);
  const layer = document.createElement('div');
  layer.className = 'victory';
  layer.setAttribute('aria-hidden','true');
  const badge = document.createElement('strong');
  badge.textContent = title || (flower ? '🌸' : space ? '✦' : '🏆');
  layer.append(badge);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (let i = 0; i < 32; i++) {
      const bit = document.createElement('i');
      const angle = i * Math.PI / 16;
      bit.textContent = flower ? (i % 2 ? '🌼' : '🌸') : space ? '✦' : '■';
      bit.style.color = ['#ffe276','#ff829b','#70ffe3','#bfadff'][i % 4];
      bit.style.setProperty('--dx', Math.cos(angle) * (23 + i % 5 * 6) + 'vmin');
      bit.style.setProperty('--dy', Math.sin(angle) * (23 + i % 5 * 6) + 'vmin');
      bit.style.animationDelay = i % 4 * 55 + 'ms';
      layer.append(bit);
    }
  }
  document.querySelector('.victory')?.remove();
  (document.querySelector('dialog[open]') || document.body).append(layer);
  setTimeout(() => layer.remove(), 1650);
};
