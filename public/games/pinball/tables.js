const table = new URLSearchParams(location.search).get('table')
const root = document.documentElement

function scores() {
  for (const key of ['solarBest', 'lunarBest']) {
    try {
      const best = Number(localStorage.getItem(key))
      if (Number.isSafeInteger(best) && best > 0) document.getElementById(key).textContent = best.toLocaleString()
    } catch {
      // Scoring still works in memory when the browser blocks storage.
    }
  }
}

// Keep table switches out of the parent Arcade's back-button history.
if (window.frameElement?.closest('#player')) {
  document.querySelectorAll('.table, .switch').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      location.replace(link.href)
    })
  })
}

if (table === 'solar' || table === 'lunar') {
  root.classList.remove('picking')
  root.classList.toggle('lunar', table === 'lunar')
  import('./view.js').catch(() => {
    root.classList.remove('lunar')
    root.classList.add('picking')
    document.getElementById('problem').hidden = false
    scores()
  })
} else {
  scores()
  window.addEventListener('pageshow', scores)
}
