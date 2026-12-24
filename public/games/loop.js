/* Shared animation-frame helper. Games keep their own tick; this only
   stops scheduling while the page is hidden or the caller reports paused. */
(function (root) {
  function holdLoop(step, options) {
    const paused = options && options.paused;
    let raf = 0;
    let last = 0;
    function running() {
      return !document.hidden && !(paused && paused());
    }
    function frame(now) {
      raf = 0;
      if (!running()) {
        last = 0;
        return;
      }
      const dt = last ? now - last : 0;
      last = now;
      step(now, dt);
      if (running()) raf = requestAnimationFrame(frame);
    }
    function kick() {
      if (!raf && running()) raf = requestAnimationFrame(frame);
    }
    function onVis() {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
        options && options.onHide && options.onHide();
      } else {
        options && options.onShow && options.onShow();
        kick();
      }
    }
    document.addEventListener('visibilitychange', onVis);
    kick();
    return {
      kick,
      stop() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
        document.removeEventListener('visibilitychange', onVis);
      },
    };
  }
  root.oltHoldLoop = holdLoop;
})(window);
