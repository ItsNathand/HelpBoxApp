import { config } from './config.ts'
import { locale } from './labels.ts'

const key = 'helpbox:accessibility'
const defaults = { textSize: 'medium' as 'small' | 'medium' | 'large', contrast: false, readAloud: false, lessMotion: false }
export type AccessibilitySettings = typeof defaults

let settings = defaults

function apply() {
  const root = document.documentElement
  root.dataset.textSize = settings.textSize
  root.toggleAttribute('data-high-contrast', settings.contrast)
  root.toggleAttribute('data-less-motion', settings.lessMotion)
}

if (config.demoClient) {
  try {
    settings = { ...defaults, ...JSON.parse(localStorage.getItem(key) || '{}') }
  } catch { /* Without storage the settings last until the page closes. */ }
  apply()
}

export const accessibility = () => settings

export function saveAccessibility(change: Partial<AccessibilitySettings>) {
  settings = { ...settings, ...change }
  try { localStorage.setItem(key, JSON.stringify(settings)) } catch { /* See above. */ }
  apply()
  return settings
}

export const stopReading = () => globalThis.speechSynthesis?.cancel()

export function readScreen() {
  stopReading()
  // Never talk over the agent.
  if (!settings.readAloud || !globalThis.speechSynthesis || document.querySelector('.call-live')) return
  const text = document.querySelector<HTMLElement>('.app-screen')?.innerText.trim()
  if (!text) return
  const speech = new SpeechSynthesisUtterance(text.replace(/\n+/g, '. '))
  speech.lang = locale
  speechSynthesis.speak(speech)
}
