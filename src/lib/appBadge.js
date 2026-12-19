// Optional installed-app icon badge. The in-app bell is always available.
// Browser support varies, and foreground polling is not push delivery.
export function updateAppBadge(count) {
  try {
    const task = Number.isSafeInteger(count) && count>0
      ? globalThis.navigator?.setAppBadge?.(count)
      : globalThis.navigator?.clearAppBadge?.();
    task?.catch?.(()=>{});
  } catch { /* Unsupported or denied by the browser. */ }
}
