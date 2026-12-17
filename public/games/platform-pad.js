// Bind each sector separately so a player can jump while holding a direction.
function bindPlatformPad(pad, onPress, onRelease) {
  for (const button of pad.querySelectorAll('button')) {
    const direction = button.className;
    function press() {
      button.classList.add('held');
      onPress(direction);
    }
    function release() {
      button.classList.remove('held');
      onRelease(direction);
    }
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      press();
    });
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', event => event.preventDefault());
    button.addEventListener('click', event => {
      if (event.detail !== 0) return;
      press();
      setTimeout(release, 120);
    });
    window.addEventListener('blur', release);
  }
}
