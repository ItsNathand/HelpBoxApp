import { tr } from './staff-text.ts'

export function callTitle(room: string) {
  return tr('Call {n}', room.slice(-6).toUpperCase())
}
