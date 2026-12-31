import { useEffect } from 'react';

// Refresh panel data in place. A full reload could erase a one-time credential.
export function usePanelRefresh(read) {
  useEffect(() => {
    function pull(event) {
      event.preventDefault();
      read();
    }
    window.addEventListener('olt-pull-refresh', pull);
    return () => window.removeEventListener('olt-pull-refresh', pull);
  }, [read]);
}
