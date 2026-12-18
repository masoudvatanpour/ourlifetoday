(() => {
  const root = document.documentElement;
  const player = document.querySelector('#player');
  const mode = new URLSearchParams(location.search).get('mode');
  if (player && (mode === 'free' || mode === 'timed')) root.dataset.game = 'memory';

  // WebKit can pan the outer page even when the iframe has no scroll range.
  function preventPan(event) {
    if (event.cancelable && !event.target.closest('input, textarea, #recap-content')) {
      event.preventDefault();
    }
  }
  const touchOptions = { passive: false, capture: true };

  if (player && !root.dataset.game) {
    let catalogY = 0;

    // Keep the catalog mounted so closing a game preserves its scroll position.
    function launch(url, title) {
      catalogY = window.scrollY;
      document.body.style.top = -catalogY + 'px';
      root.classList.add('playing');
      document.addEventListener('touchmove', preventPan, touchOptions);
      const frame = document.createElement('iframe');
      frame.title = title;
      frame.src = url;
      frame.addEventListener('load', () => frame.focus(), { once: true });
      player.append(frame);
      player.showModal();
      // Browsers may deny fullscreen. The dialog still fills the viewport.
      root.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
    }

    document.querySelectorAll('a.collection-card').forEach(card => {
      card.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        launch(card.href, card.querySelector('h3').textContent);
      });
    });
    for (const [id, mode] of [['play', 'free'], ['timed', 'timed']]) {
      document.getElementById(id).addEventListener('click', () =>
        launch('./?mode=' + mode, 'Memory Match'));
    }
    player.addEventListener('cancel', event => event.preventDefault());
    player.querySelector('.exit-game').addEventListener('click', () => {
      player.querySelector('iframe').remove();
      player.close();
      document.removeEventListener('touchmove', preventPan, touchOptions);
      root.classList.remove('playing');
      document.body.style.removeProperty('top');
      window.scrollTo({ top: catalogY, behavior: 'instant' });
      if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
    });
    return;
  }

  document.addEventListener('touchmove', preventPan, touchOptions);
  const stage = document.querySelector('body > main, body > .wrap');
  if (window.frameElement?.closest('#player')) root.classList.add('embedded');

  // Fit the actual content again when a game changes screens or rotates.
  const observer = new ResizeObserver(() => {
    const scale = Math.min(1.35, document.body.clientHeight / stage.offsetHeight,
      document.body.clientWidth / stage.offsetWidth);
    stage.style.transform = 'scale(' + scale + ')';
  });
  observer.observe(document.body);
  observer.observe(stage);
})();
