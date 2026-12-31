// The agent writes a recap during the call. It reaches the passenger's page as it is
// typed, so it is there whoever ends the call, and shows on the call-ended screen.
export const recapTopic = 'helpbox-recap'
export const recapLimit = 1000
const key = 'helpbox:recap'

let saved = { room: '', text: '' }

export function saveRecap(room: string, text: string) {
  saved = { room, text: text.slice(0, recapLimit) }
  try { sessionStorage.setItem(key, JSON.stringify(saved)) } catch { /* It lasts until a refresh. */ }
}

export function readRecap(room: string) {
  if (saved.room !== room) {
    try {
      const { room: storedRoom, text } = JSON.parse(sessionStorage.getItem(key) || '{}')
      if (storedRoom === room && typeof text === 'string') saved = { room, text }
    } catch { /* See above. */ }
  }
  return saved.room === room ? saved.text : ''
}

export function clearRecap() {
  saved = { room: '', text: '' }
  try { sessionStorage.removeItem(key) } catch { /* See above. */ }
}

// One step per line.
export const recapSteps = (text: string) => text.split('\n').map(step => step.trim()).filter(Boolean)
