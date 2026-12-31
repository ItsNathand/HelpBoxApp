import { createTokenApp } from './app.ts'
import { defaultRoomPrefix } from '../../clients/shared/src/rooms.ts'

export default createTokenApp([
  defaultRoomPrefix,
  'helpbox-via-',
  'helpbox-demo-',
])
