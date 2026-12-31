import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { ComponentType } from 'react'

export function mount(App: ComponentType) {
  const root = document.getElementById('root')
  if (!root) throw new Error('App root element is missing')
  createRoot(root).render(<StrictMode><App /></StrictMode>)
}
