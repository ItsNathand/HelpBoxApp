import { createTokenApp } from './app.ts'
import { defaultRoomPrefix } from '../../webclient/src/rooms.ts'

export default createTokenApp([
  defaultRoomPrefix,
  'helpbox-via-',
  'helpbox-demo-',
])
